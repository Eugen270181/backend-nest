import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { UserOrmEntity } from './user.orm-entity';

@Entity({ name: 'sessions' })
@Index('idx_sessions_user_id', ['userId'])
export class SessionOrmEntity {
  @PrimaryColumn({ name: 'device_id', type: 'uuid' })
  deviceId: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => UserOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', referencedColumnName: 'id' })
  user: UserOrmEntity;

  @Column({ type: 'varchar', length: 45 })
  ip: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ name: 'token_version', type: 'uuid' })
  tokenVersion: string;

  @Column({ name: 'last_active_date', type: 'timestamptz' })
  lastActiveDate: Date;

  @Column({ name: 'exp_date', type: 'timestamptz' })
  expDate: Date;
}
