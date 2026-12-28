type MeViewSource = {
  id: string;
  login: string;
  email: string;
  createdAt: Date;
};

export class MeViewDto {
  email: string;
  login: string;
  userId: string;

  static mapToView(user: MeViewSource): MeViewDto {
    const dto = new MeViewDto();
    dto.userId = user.id;
    dto.login = user.login;
    dto.email = user.email;

    return dto;
  }
}
