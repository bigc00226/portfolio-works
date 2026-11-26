/** 社員（申請者・承認者） */
export type User = { id: string; name: string; title: string; role: string; dept_id: string | null; section_id: string | null };
/** 不在（出張・休暇）と、その間の代理 */
export type Absence = { user_id: string; starts_on: string; ends_on: string; deputy_id: string; reason: string };

export type Org = ReturnType<typeof makeOrg>;

/** 組織（社員と不在）：承認ルートを組み立てるときに、課長・部長・役割の担当者・代理を引く */
export function makeOrg(users: User[], absences: Absence[]) {
  const find = (f: (u: User) => boolean, what: string) => {
    const u = users.find(f);
    if (!u) throw new Error(`見つかりません：${what}`);
    return u;
  };
  return {
    users,
    user: (id: string) => find((u) => u.id === id, `社員 ${id}`),
    /** 所属課の課長 */
    chiefOf: (me: User) => find((u) => u.role === 'chief' && u.section_id === me.section_id, `${me.name} の課長`),
    /** 所属部の部長 */
    headOf: (me: User) => find((u) => u.role === 'head' && u.dept_id === me.dept_id, `${me.name} の部長`),
    /** 経理・法務・取締役などの担当者 */
    byRole: (role: string) => find((u) => u.role === role, role),
    /** その日に不在なら、代理の社員 */
    deputyOf: (u: User, date: string) => {
      const a = absences.find((x) => x.user_id === u.id && x.starts_on <= date && date <= x.ends_on);
      return a ? find((x) => x.id === a.deputy_id, `${u.name} の代理`) : null;
    },
  };
}
