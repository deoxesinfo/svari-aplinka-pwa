import {useSyncExternalStore} from "react";import {pendingPhotos,subscribePhotos} from "./pwa-update-contract.mjs";
export function usePendingPhotos(){return useSyncExternalStore(subscribePhotos,pendingPhotos,pendingPhotos);}
