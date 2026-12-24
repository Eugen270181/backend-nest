import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserExternalViewDto } from './external-dto/user.external-view-dto';
import { CoreConfig } from '../../../../core/core.config';
import { UserOrmEntity } from '../user.orm-entity';

@Injectable()
export class UsersExternalQueryRepository {
  constructor(
    private coreConfig: CoreConfig,
    @InjectRepository(UserOrmEntity)
    private readonly usersOrmRepo: Repository<UserOrmEntity>,
  ) {
    if (this.coreConfig.IOC_LOG)
      console.log('UsersExternalQueryRepository created');
  }

  async getById(id: string): Promise<UserExternalViewDto | null> {
    try {
      const user = await this.usersOrmRepo.findOneBy({ id });
      return user ? UserExternalViewDto.mapToView(user) : null;
    } catch (e) {
      const pgCode =
        (e as { driverError?: { code?: string } })?.driverError?.code ??
        (e as { code?: string })?.code;
      if (pgCode === '22P02') return null;
      throw e;
    }
  }
}

// import { Injectable } from '@nestjs/common';
// import { DataSource } from 'typeorm';
// import { UserExternalViewDto } from './external-dto/user.external-view-dto';
// import { CoreConfig } from '../../../../core/core.config';
//
// @Injectable()
// export class UsersExternalQueryRepository {
//   constructor(
//     private coreConfig: CoreConfig,
//     private readonly dataSource: DataSource,
//   ) {
//     if (this.coreConfig.IOC_LOG)
//       console.log('UsersExternalQueryRepository created');
//   }
//
//   async getById(id: string): Promise<UserExternalViewDto | null> {
//     try {
//       const rows = await this.dataSource.query(
//         'SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1',
//         [id],
//       );
//       return rows.length ? UserExternalViewDto.mapRowToView(rows[0]) : null;
//     } catch (e) {
//       //невалидный uuid -> «не найдено» (аналог CastError в Mongo)
//       if ((e as { code?: string })?.code === '22P02') return null;
//       throw e;
//     }
//   }
// }
