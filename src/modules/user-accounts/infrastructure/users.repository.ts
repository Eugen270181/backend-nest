import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User, UserDocument } from '../domain/user.entity';
import { CoreConfig } from '../../../core/core.config';
import { UserOrmEntity } from './user.orm-entity';

@Injectable()
export class UsersRepository {
  constructor(
    private coreConfig: CoreConfig,
    private readonly dataSource: DataSource,
    @InjectRepository(UserOrmEntity)
    private readonly usersOrmRepo: Repository<UserOrmEntity>,
  ) {
    if (this.coreConfig.IOC_LOG) console.log('UsersRepository created');
  }

  // ORM-сущность -> чистая доменная сущность
  private mapToUser(orm: UserOrmEntity): User {
    const user = new User();

    user.id = orm.id;
    user.login = orm.login;
    user.email = orm.email;
    user.passwordHash = orm.passwordHash;
    user.isConfirmed = orm.isConfirmed;

    user.emailConfirmation =
      orm.emailConfirmationCode && orm.emailExpirationDate
        ? {
            confirmationCode: orm.emailConfirmationCode,
            expirationDate: orm.emailExpirationDate,
          }
        : null;

    user.passConfirmation =
      orm.passConfirmationCode && orm.passExpirationDate
        ? {
            confirmationCode: orm.passConfirmationCode,
            expirationDate: orm.passExpirationDate,
          }
        : null;

    user.createdAt = orm.createdAt;
    user.updatedAt = orm.updatedAt;
    user.deletedAt = orm.deletedAt;

    return user;
  }

  async save(user: UserDocument): Promise<void> {
    const payload = {
      login: user.login,
      email: user.email,
      passwordHash: user.passwordHash,
      isConfirmed: user.isConfirmed,
      emailConfirmationCode: user.emailConfirmation?.confirmationCode ?? null,
      emailExpirationDate: user.emailConfirmation?.expirationDate ?? null,
      passConfirmationCode: user.passConfirmation?.confirmationCode ?? null,
      passExpirationDate: user.passConfirmation?.expirationDate ?? null,
      deletedAt: user.deletedAt,
    };

    if (!user.id) {
      // новый юзер -> INSERT; id не передаём, Postgres сгенерирует UUID сам
      const ormEntity = this.usersOrmRepo.create(payload);
      const saved = await this.usersOrmRepo.save(ormEntity);

      user.id = saved.id;
      user.createdAt = saved.createdAt;
      user.updatedAt = saved.updatedAt;
    } else {
      // существующий -> прямой UPDATE без лишнего SELECT; @UpdateDateColumn обновится сам
      await this.usersOrmRepo.update({ id: user.id }, payload);
    }
  }

  /**
   * Password reset is one atomic security operation:
   * update the hash, consume the recovery code and revoke every device session.
   * Access tokens are session-bound, so deleting these rows invalidates them too.
   */
  async updatePasswordAndRevokeSessions(
    user: UserDocument,
    recoveryCode: string,
  ): Promise<boolean> {
    if (!user.id) {
      throw new Error('Cannot reset password for a user without an id.');
    }

    return this.dataSource.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(UserOrmEntity)
        .set({
          passwordHash: user.passwordHash,
          passConfirmationCode: null,
          passExpirationDate: null,
        })
        .where('id = :id', { id: user.id })
        .andWhere('deleted_at IS NULL')
        .andWhere('pass_confirmation_code = :code', { code: recoveryCode })
        .andWhere('pass_expiration_date > NOW()')
        .execute();

      // A concurrent request may already have consumed the code; report failure without changing sessions.
      if (!result.affected) return false;

      // Пока нет SessionOrmEntity — оставляем raw SQL внутри той же транзакции
      await manager.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
      return true;
    });
  }

  async findById(id: string): Promise<UserDocument | null> {
    try {
      const orm = await this.usersOrmRepo.findOneBy({ id });
      return orm ? this.mapToUser(orm) : null;
    } catch (e) {
      // В TypeORM ошибка Postgres (22P02) оборачивается в QueryFailedError -> лежит в driverError.code
      const pgCode =
        (e as { driverError?: { code?: string } })?.driverError?.code ??
        (e as { code?: string })?.code;
      if (pgCode === '22P02') return null;
      throw e;
    }
  }

  async findByLogin(login: string): Promise<UserDocument | null> {
    const orm = await this.usersOrmRepo.findOneBy({ login });
    return orm ? this.mapToUser(orm) : null;
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    const orm = await this.usersOrmRepo.findOneBy({ email });
    return orm ? this.mapToUser(orm) : null;
  }

  async findByLoginOrEmail(loginOrEmail: string): Promise<UserDocument | null> {
    // Массив в where = условие OR
    const orm = await this.usersOrmRepo.findOne({
      where: [{ login: loginOrEmail }, { email: loginOrEmail }],
    });
    return orm ? this.mapToUser(orm) : null;
  }

  async findUserByRegConfirmCode(code: string): Promise<UserDocument | null> {
    const orm = await this.usersOrmRepo.findOneBy({
      emailConfirmationCode: code,
    });
    return orm ? this.mapToUser(orm) : null;
  }

  async findUserByPassConfirmCode(code: string): Promise<UserDocument | null> {
    const orm = await this.usersOrmRepo.findOneBy({
      passConfirmationCode: code,
    });
    return orm ? this.mapToUser(orm) : null;
  }

  async deleteUserById(id: string) {
    // паритет с прежним DELETE FROM users — жёсткое удаление (не softDelete)
    await this.usersOrmRepo.delete(id);
  }
}
// import { Injectable } from '@nestjs/common';
// import { DataSource } from 'typeorm';
// import { User, UserDocument } from '../domain/user.entity';
// import { CoreConfig } from '../../../core/core.config';
//
// @Injectable()
// export class UsersRepository {
//   constructor(
//     private coreConfig: CoreConfig,
//     private readonly dataSource: DataSource,
//   ) {
//     if (this.coreConfig.IOC_LOG) console.log('UsersRepository created');
//   }
//
//   //строка таблицы (snake_case) -> доменная сущность (camelCase),
//   //вложенные объекты собираются обратно из пар колонок
//   private mapToUser(row: any): User {
//     const user = new User();
//
//     user.id = row.id;
//     user.login = row.login;
//     user.email = row.email;
//     user.passwordHash = row.password_hash;
//     user.isConfirmed = row.is_confirmed;
//
//     user.emailConfirmation = row.email_confirmation_code
//       ? {
//           confirmationCode: row.email_confirmation_code,
//           expirationDate: row.email_expiration_date,
//         }
//       : null;
//
//     user.passConfirmation = row.pass_confirmation_code
//       ? {
//           confirmationCode: row.pass_confirmation_code,
//           expirationDate: row.pass_expiration_date,
//         }
//       : null;
//
//     user.createdAt = row.created_at;
//     user.updatedAt = row.updated_at;
//     user.deletedAt = row.deleted_at;
//
//     return user;
//   }
//
//   //общий поиск: where — только наши строки-константы,
//   //пользовательские значения — строго через параметры $1/$2 (защита от SQL-инъекций)
//   private async findOne(
//     where: string,
//     params: unknown[],
//   ): Promise<UserDocument | null> {
//     const rows = await this.dataSource.query(
//       `SELECT * FROM users WHERE ${where} AND deleted_at IS NULL LIMIT 1`,
//       params,
//     );
//     return rows.length ? this.mapToUser(rows[0]) : null;
//   }
//
//   async save(user: UserDocument): Promise<void> {
//     if (!user.id) {
//       //новый юзер -> INSERT, база сама генерирует id/created_at/updated_at,
//       //RETURNING пишет их обратно в объект (аналог того, что Mongo клал _id при save)
//       const rows = await this.dataSource.query(
//         `INSERT INTO users
//            (login, email, password_hash, is_confirmed,
//             email_confirmation_code, email_expiration_date,
//             pass_confirmation_code, pass_expiration_date)
//          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
//          RETURNING id, created_at, updated_at`,
//         [
//           user.login,
//           user.email,
//           user.passwordHash,
//           user.isConfirmed,
//           user.emailConfirmation?.confirmationCode ?? null,
//           user.emailConfirmation?.expirationDate ?? null,
//           user.passConfirmation?.confirmationCode ?? null,
//           user.passConfirmation?.expirationDate ?? null,
//         ],
//       );
//       user.id = rows[0].id;
//       user.createdAt = rows[0].created_at;
//       user.updatedAt = rows[0].updated_at;
//     } else {
//       //существующий -> UPDATE; updated_at обновляем вручную (плагина timestamps больше нет)
//       await this.dataSource.query(
//         `UPDATE users SET
//            login = $2, email = $3, password_hash = $4, is_confirmed = $5,
//            email_confirmation_code = $6, email_expiration_date = $7,
//            pass_confirmation_code = $8, pass_expiration_date = $9,
//            deleted_at = $10, updated_at = now()
//          WHERE id = $1`,
//         [
//           user.id,
//           user.login,
//           user.email,
//           user.passwordHash,
//           user.isConfirmed,
//           user.emailConfirmation?.confirmationCode ?? null,
//           user.emailConfirmation?.expirationDate ?? null,
//           user.passConfirmation?.confirmationCode ?? null,
//           user.passConfirmation?.expirationDate ?? null,
//           user.deletedAt,
//         ],
//       );
//     }
//   }
//
//   /**
//    * Password reset is one atomic security operation:
//    * update the hash, consume the recovery code and revoke every device session.
//    * Access tokens are session-bound, so deleting these rows invalidates them too.
//    */
//   async updatePasswordAndRevokeSessions(
//     user: UserDocument,
//     recoveryCode: string,
//   ): Promise<boolean> {
//     if (!user.id) {
//       throw new Error('Cannot reset password for a user without an id.');
//     }
//
//     return this.dataSource.transaction(async (manager) => {
//       const [updatedUsers] = await manager.query(
//         `UPDATE users
//          SET password_hash = $2,
//              pass_confirmation_code = NULL,
//              pass_expiration_date = NULL,
//              updated_at = now()
//          WHERE id = $1
//            AND deleted_at IS NULL
//            AND pass_confirmation_code = $3
//            AND pass_expiration_date > now()
//          RETURNING id`,
//         [user.id, user.passwordHash, recoveryCode],
//       );
//
//       // A concurrent request may already have consumed the code; report failure without changing sessions.
//       if (!updatedUsers.length) return false;
//
//       await manager.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
//       return true;
//     });
//   }
//
//   async findById(id: string): Promise<UserDocument | null> {
//     try {
//       return await this.findOne('id = $1', [id]);
//     } catch (e) {
//       //22P02 = invalid_text_representation (невалидный uuid) — аналог CastError в Mongo
//       if ((e as { code?: string })?.code === '22P02') return null;
//       throw e; //обрыв коннекта и пр. → 500
//     }
//   }
//
//   async findByLogin(login: string): Promise<UserDocument | null> {
//     return this.findOne('login = $1', [login]);
//   }
//
//   async findByEmail(email: string): Promise<UserDocument | null> {
//     return this.findOne('email = $1', [email]);
//   }
//
//   async findByLoginOrEmail(loginOrEmail: string): Promise<UserDocument | null> {
//     return this.findOne('(login = $1 OR email = $1)', [loginOrEmail]);
//   }
//
//   async findUserByRegConfirmCode(code: string): Promise<UserDocument | null> {
//     return this.findOne('email_confirmation_code = $1', [code]);
//   }
//
//   async findUserByPassConfirmCode(code: string): Promise<UserDocument | null> {
//     return this.findOne('pass_confirmation_code = $1', [code]);
//   }
//
//   async deleteUserById(id: string) {
//     //паритет с прежним deleteOne — жёсткое удаление
//     await this.dataSource.query('DELETE FROM users WHERE id = $1', [id]);
//   }
// }
