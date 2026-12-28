import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Session, SessionDocument } from '../domain/session.entity';
import { CoreConfig } from '../../../core/core.config';
import { SessionOrmEntity } from './session.orm-entity';

@Injectable()
export class SessionsRepository {
  constructor(
    private coreConfig: CoreConfig,
    @InjectRepository(SessionOrmEntity)
    private readonly sessionsOrmRepo: Repository<SessionOrmEntity>,
  ) {
    if (this.coreConfig.IOC_LOG) console.log('SessionsRepository created');
  }

  // ORM-сущность -> доменная сущность
  private mapToSession(orm: SessionOrmEntity): Session {
    const session = new Session();

    session.deviceId = orm.deviceId;
    session.userId = orm.userId;
    session.ip = orm.ip;
    session.title = orm.title;
    session.tokenVersion = orm.tokenVersion;
    session.lastActiveDate = orm.lastActiveDate;
    session.expDate = orm.expDate;

    return session;
  }

  //deviceId известен ещё до INSERT (генерируется приложением), поэтому save() — UPSERT:
  //логин -> INSERT новой сессии, refresh той же сессии -> DO UPDATE
  //(аналог прежнего sessionDocument.save(), который сам решал insert/update)
  async save(session: SessionDocument): Promise<void> {
    await this.sessionsOrmRepo.upsert(
      {
        deviceId: session.deviceId,
        userId: session.userId,
        ip: session.ip,
        title: session.title,
        tokenVersion: session.tokenVersion,
        lastActiveDate: session.lastActiveDate,
        expDate: session.expDate,
      },
      ['deviceId'],
    );
  }

  /**
   * Atomically rotate a refresh token only if the exact old version is still active.
   * A stale/concurrent refresh cannot overwrite a newer version or resurrect a deleted session.
   */
  async rotateSessionToken(
    deviceId: string,
    userId: string,
    expectedTokenVersion: string,
    newTokenVersion: string,
    lastActiveDate: Date,
    expDate: Date,
  ): Promise<boolean> {
    const result = await this.sessionsOrmRepo
      .createQueryBuilder()
      .update(SessionOrmEntity)
      .set({
        tokenVersion: newTokenVersion,
        lastActiveDate,
        expDate,
      })
      .where('device_id = :deviceId', { deviceId })
      .andWhere('user_id = :userId', { userId })
      .andWhere('token_version = :expectedTokenVersion', {
        expectedTokenVersion,
      })
      .andWhere('exp_date > NOW()')
      .execute();

    return (result.affected ?? 0) > 0;
  }

  async findSessionById(deviceId: string): Promise<SessionDocument | null> {
    try {
      const orm = await this.sessionsOrmRepo.findOneBy({ deviceId });
      return orm ? this.mapToSession(orm) : null;
    } catch (e) {
      //22P02 = invalid_text_representation (невалидный uuid) — аналог CastError в Mongo
      const pgCode =
        (e as { driverError?: { code?: string } })?.driverError?.code ??
        (e as { code?: string })?.code;
      if (pgCode === '22P02') return null;
      throw e; //обрыв коннекта и пр. → 500
    }
  }

  //передаем также userId чтобы случайно не удалить чужую сессию - подстраховка
  async deleteUserSessionById(
    deviceId: string,
    userId: string,
  ): Promise<boolean> {
    const result = await this.sessionsOrmRepo.delete({ deviceId, userId });
    return (result.affected ?? 0) > 0;
  }

  async DeleteUserSessionsExcCur(
    deviceId: string,
    userId: string,
  ): Promise<boolean> {
    const result = await this.sessionsOrmRepo.delete({
      userId,
      deviceId: Not(deviceId),
    });
    return (result.affected ?? 0) > 0;
  }
}
