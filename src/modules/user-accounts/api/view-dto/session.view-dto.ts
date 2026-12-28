type SessionViewSource = {
  ip: string;
  title: string;
  lastActiveDate: Date;
  deviceId: string;
};

export class SessionViewDto {
  ip: string;
  title: string;
  lastActiveDate: string;
  deviceId: string;

  // ORM-сущность (camelCase) -> view
  static mapToView(session: SessionViewSource): SessionViewDto {
    const dto = new SessionViewDto();

    dto.ip = session.ip;
    dto.title = session.title;
    dto.lastActiveDate = session.lastActiveDate.toISOString();
    dto.deviceId = session.deviceId;

    return dto;
  }
}
