import { UserOrmEntity } from '../../user.orm-entity';

export class UserExternalViewDto {
  id: string;
  login: string;
  email: string;
  createdAt: Date;
  // firstName: string;
  // lastName: string | null;

  static mapToView(user: UserOrmEntity): UserExternalViewDto {
    const dto = new UserExternalViewDto();
    dto.id = user.id;
    dto.login = user.login;
    dto.email = user.email;
    dto.createdAt = user.createdAt; // сверь со своим mapRowToView, есть ли там ещё поля
    return dto;
  }
}
