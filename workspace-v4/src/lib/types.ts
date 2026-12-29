export type AddressType = "laiptine" | "teritorija" | "abu";
export type JobType = "laiptine" | "teritorija" | "patikrinimas" | "abu" | "kita";
export type JobStatus = "laukia" | "atlikta";
export type PhotoTag = "pries" | "po" | "problema";
export type Inspection = "patikrinta" | "taisyti" | null;
export type Priority = "zema" | "vidutine" | "auksta";
export type PersonRole = "darbuotojas" | "vadybininkas" | "kandidatas";
export const PERSON_ROLE_LABEL: Record<PersonRole, string> = {
  darbuotojas: "Darbuotojas (-a)",
  vadybininkas: "Vadybininkas (-ė)",
  kandidatas: "Kandidatas (-ė)",
};
export type PersonStatus = "aktyvus" | "atostogos" | "nebedirba" | "kandidatas";
/** Būsima prisijungimo rolė ir profesija saugomos atskirai. */
export type PersonPosition = "valytojas" | "kiemsargis" | "valytojas_kiemsargis" | "vadybininkas" | "kita" | "";
export const PERSON_POSITION_LABEL: Record<Exclude<PersonPosition, "">, string> = {
  valytojas: "Valytojas (-a)",
  kiemsargis: "Kiemsargis (-ė)",
  valytojas_kiemsargis: "Kiemsargis + valytojas (-a)",
  vadybininkas: "Vadybininkas (-ė)",
  kita: "Kitos pareigos",
};
export const personPositionLabel = (p: Pick<Person, "position" | "positionTitle" | "role">): string =>
  p.position === "valytojas_kiemsargis" ? PERSON_POSITION_LABEL.valytojas_kiemsargis : p.positionTitle?.trim() || (p.position === "" ? "" : PERSON_POSITION_LABEL[p.position || (p.role === "vadybininkas" ? "vadybininkas" : "kita")]);
/** Empty personnel group hides only its display label. Operational role and account privileges are unchanged. */
export const personGroupLabel = (p: Pick<Person, "role" | "showPersonnelGroup">): string =>
  p.showPersonnelGroup === false ? "" : PERSON_ROLE_LABEL[p.role];
import type { LocationResult, GpsRadius } from "./gps";
export type EmploymentPeriod = { startedAt?: string; endedAt?: string };
export interface Person {
  id: string;
  name: string;
  role: PersonRole;
  /** Optional personnel group display; false means "Nepasirinkta", without altering operational role. */
  showPersonnelGroup?: boolean;
  /** Actual job title; separate from account permissions. */
  position?: PersonPosition | undefined;
  /** Original job title, preserving exact wording from personnel records. */
  positionTitle?: string;
  /** Company employee number (text so leading zeroes remain intact). */
  employeeCode?: string;
  temporaryWorker?:boolean;
  contactEmail?:string;
  status: PersonStatus;
  notes: string;
  phone?: string | undefined; // optional staff contact, available only to authorized personnel
  /** Private residence; admin personnel card only. Never projected to staff APIs. */
  homeAddress?: string;
  homeCity?: string;
  homeCityOther?: string;
  avatarPhotoId?: string; // local DEMO IndexedDB only, never public URL
  createdAt: string; // when profile was entered, NOT the hire date
  startedAt?: string | undefined; // current/latest hire date
  endedAt?: string | undefined; // most recent departure
  employmentPeriods?: EmploymentPeriod[]; // preserved after employee returns
}
export type RecruitmentLink = { id: string; title: string; url: string; notes: string; createdAt: string; active?:boolean };
export type ObjectStatus = "aktyvus" | "naujas" | "sustabdytas" | "nebeaptarnaujamas";
export const OBJECT_STATUS_LABEL: Record<ObjectStatus, string> = {
  aktyvus: "Aktyvus", naujas: "Naujas", sustabdytas: "Sustabdytas", nebeaptarnaujamas: "Nebeteikiamos paslaugos",
};


export interface Address {
  id: string;
  latitude?: number;
  longitude?: number;
  /** Set only after an administrator confirms a pin on the map. */
  gpsLocationConfirmed?: boolean;
  /** Normalized address when the location was approved. */
  gpsReference?: string;
  /** Opt-in location protection for the whole address (jobs and photos). */
  gpsProtectionEnabled?: boolean;
  street: string;
  city: string;
  status?: ObjectStatus;
  /** Archived addresses are recoverable; soft-deleted addresses are not in app. */
  archivedAt?: string;
  deletedAt?: string;
  preArchiveStatus?: ObjectStatus;
  /** Nuolatinis objekto prioritetas, nesusijęs su konkretaus darbo skubumu. */
  isPriority?: boolean;
  serviceStartedAt?: string; // YYYY-MM-DD
  serviceEndedAt?: string; // YYYY-MM-DD

  type: AddressType;
  entrances: number;
  entranceDetails?: {number:number;code:string;floorCount?:number|null;notes?:string;waterLocation?:string;toolLocation?:string;instructions?:string;stairMultiplier?:1|2|3|null}[];
  planPhotoIds?: string[];
  stairwellVisitsPerWeek?: number;
  territoryVisitsPerWeek?: number;
  buildingFloorCount?: number|null;
  stairMultiplier?:1|2|3|null;
  territoryEntranceNumber?: number|null;
  territoryAreaM2?: number|null;
  propertyAdministrator?: ""|"Bustas"|"Santermita"|"Kita";
  propertyAdministratorOther?: string;
  territoryAreaOutdated?: boolean;
  territoryObservations?: string;
  territoryAccessCode?: string;
  territoryInstructions?: string;
  territoryToolsLocation?: string;
  waterLocation?: string;
  toolLocation?: string;
  instructions: string;
  accessCode: string;
  notes: string;
  createdAt: string;
}

export interface HistoryEntry {
  at: string;
  text: string;
  workAction?: "missed"|"transfer"|"completed"|"reopened"|"cancelled"|"undoMissed"|"tabelisVerified"|"tabelisLinked";
  target?:"plan"|"completion"|"assignment";
  undoOf?:string;
  tabelis?:TabelisFact;
  workDay?:string;
  originalDate?:string;
  personId?:string|null;
  personName?:string;
  fromPersonId?:string|null;
  fromPersonName?:string;
  actorId?:string;
}

export interface Comment {
  id: string;
  at: string;
  text: string;
  authorId?: string;
  authorName?: string;
  authorRole?: "admin" | "manager" | "worker";
}

export type TabelisFact={version:1;addressId:string;addressName:string;type:JobType;personId:string|null;personName:string;stairs:number|null;territory:number|null;entranceNumbers?:number[];stairWeights?:{number:number;units:number}[];partialEntrances?:boolean;partialTerritory?:boolean;capturedAt:string;verifiedAt?:string;verifiedBy?:string};
export interface Job {
  jobName?: string;
  /** Explicit job-specific entrance numbers; legacy jobs may omit this. */
  entranceNumbers?:number[];
  tabelisPlan?:TabelisFact;
  tabelisCompletion?:TabelisFact;
  id: string;
  gpsRequired?: boolean;
  gpsRadiusMeters?: GpsRadius;
  gpsVerification?: LocationResult;
  gpsOverride?: {checkedAt:string;reason:string};
  addressId: string;
  type: JobType;
  worker: string;
  managerId?: string;
  date: string; // original scheduled date YYYY-MM-DD
  priority: Priority;
  instructions: string;
  status: JobStatus;
  inspection: Inspection;
  notes: string;
  completedAt?: string;
  createdAt: string;
  comments: Comment[];
  history: HistoryEntry[];
  parentJobId?: string;
  /** Retain history while hiding archived work. */
  archivedAt?: string;
  /** Set only for future pending jobs suspended by an address archive. */
  archivedByAddressAt?: string;
  /** Tombstone prevents recurring generators from re-creating deleted dates. */
  deletedAt?: string;
}

export interface PhotoMeta {
  id: string;
  addressId: string;
  jobId?: string;
  createdAt: string;
  width: number;
  height: number;
  size: number;
  type: string;
  tag?: PhotoTag;
  /** Server-checked GPS metadata; browser GPS is not an unforgeable proof. */
  proofMode?: "gps_live" | "admin_override";
  gpsVerifiedAt?: string;
  gpsDistanceMeters?: number;
  gpsAccuracyMeters?: number;
  gpsRadiusMeters?: number;
  gpsOverrideReason?: string;
}

export const PHOTO_TAG_LABEL: Record<PhotoTag, string> = {
  pries: "Prieš",
  po: "Po",
  problema: "Problema",
};

export const ADDRESS_TYPE_LABEL: Record<AddressType, string> = {
  laiptine: "Laiptinė",
  teritorija: "Teritorija",
  abu: "Laiptinė + teritorija",
};
export const JOB_TYPE_LABEL: Record<JobType, string> = {
  kita:"Kitas darbas",
  laiptine: "Laiptinių valymas",
  teritorija: "Teritorijos valymas",
  patikrinimas: "Patikrinimas",
  abu: "Laiptinė + teritorija",
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  zema: "Žemas",
  vidutine: "Vidutinis",
  auksta: "Aukštas",
};
export const STATUS_LABEL: Record<JobStatus, string> = {
  laukia: "Laukia",
  atlikta: "Atlikta",
};
export const INSPECTION_LABEL = {
  patikrinta: "Patikrinta",
  taisyti: "Reikia taisyti",
} as const;