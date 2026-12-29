import type {Address,Job} from "./types";
export type AddressInput=Omit<Address,"id"|"createdAt">;
export type JobInput=Pick<Job,"addressId"|"type"|"worker"|"date"|"priority"|"instructions"|"status"|"notes"|"jobName">&{assignedPersonId?:string;managerId?:string;entranceNumbers?:number[]};
export {addressPayload,jobPayload} from "./core-form-payload.mjs";
