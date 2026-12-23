import {
  Column,
  Check,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'users' })
@Index('idx_users_login_unique', ['login'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('idx_users_email_unique', ['email'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Check(
  'email_confirmation_consistency',
  '("email_confirmation_code" IS NULL) = ("email_expiration_date" IS NULL)',
)
@Check(
  'pass_confirmation_consistency',
  '("pass_confirmation_code" IS NULL) = ("pass_expiration_date" IS NULL)',
)
export class UserOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 10 })
  login: string;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ name: 'is_confirmed', type: 'boolean', default: false })
  isConfirmed: boolean;

  @Column({
    name: 'email_confirmation_code',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  emailConfirmationCode: string | null;

  @Column({
    name: 'email_expiration_date',
    type: 'timestamptz',
    nullable: true,
  })
  emailExpirationDate: Date | null;

  @Column({
    name: 'pass_confirmation_code',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  passConfirmationCode: string | null;

  @Column({
    name: 'pass_expiration_date',
    type: 'timestamptz',
    nullable: true,
  })
  passExpirationDate: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
