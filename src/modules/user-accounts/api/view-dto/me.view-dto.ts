export class MeViewDto {
  email: string;
  login: string;
  userId: string;

  static mapToView(user: {
    id: string;
    login: string;
    email: string;
    createdAt: Date;
  }): MeViewDto {
    const dto = new MeViewDto();
    dto.userId = user.id;
    dto.login = user.login;
    dto.email = user.email;

    return dto;
  }
}
