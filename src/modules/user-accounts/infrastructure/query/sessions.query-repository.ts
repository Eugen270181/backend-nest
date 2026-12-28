import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SessionViewDto } from '../../api/view-dto/session.view-dto';
import { CoreConfig } from '../../../../core/core.config';
import { SessionOrmEntity } from '../session.orm-entity';

@Injectable()
export class SessionsQueryRepository {
  constructor(
    private coreConfig: CoreConfig,
    @InjectRepository(SessionOrmEntity)
    private readonly sessionsOrmRepo: Repository<SessionOrmEntity>,
  ) {
    if (this.coreConfig.IOC_LOG) console.log('SessionsQueryRepository created');
  }

  async getById(deviceId: string): Promise<SessionViewDto | null> {
    try {
      const orm = await this.sessionsOrmRepo.findOneBy({ deviceId });
      return orm ? SessionViewDto.mapToView(orm) : null;
    } catch (e) {
      //невалидный uuid -> «не найдено» (аналог CastError в Mongo)
      const pgCode =
        (e as { driverError?: { code?: string } })?.driverError?.code ??
        (e as { code?: string })?.code;
      if (pgCode === '22P02') return null;
      throw e;
    }
  }

  async getActiveSessions(userId?: string): Promise<SessionViewDto[]> {
    //активная сессия = refresh-токен ещё не протух (замена $gt: dateNow)
    const queryBuilder = this.sessionsOrmRepo
      .createQueryBuilder('session')
      .where('session.expDate > NOW()');

    if (userId) {
      queryBuilder.andWhere('session.userId = :userId', { userId });
    }

    const sessions = await queryBuilder.getMany();
    return sessions.map((session) => SessionViewDto.mapToView(session));
  }
}
