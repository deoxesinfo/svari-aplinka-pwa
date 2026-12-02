import type {Address,Job} from "./types";
export type AddressInput=Omit<Address,"id"|"createdAt">;
export type JobInput=Pick<Job,"addressId"|"type"|"worker"|"date"|"priority"|"instructions"|"status"|"notes">&{assignedPersonId?:string;managerId?:string;gpsRequired?:boolean;gpsRadiusMeters?:30|50|100};
export {addressPayload,jobPayload} from "./core-form-payload.mjs";
