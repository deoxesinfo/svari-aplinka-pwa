import {companyInventoryCanNotify} from "@/lib/inventory-permissions.mjs";
import {CoreDataGate} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {AccountManagementCandidate} from "@/components/app/AccountManagementCandidate";
import {PushDeviceSettings} from "@/components/app/PushDeviceSettings";
import {DisplaySettings} from "@/components/app/DisplaySettings";
import {PageHeader} from "@/components/app/ui-bits";
import {Link} from "@tanstack/react-router";
import {PwaUpdateCard} from "./settings-candidate";
import {SelfPasswordCard} from "@/components/app/SelfPasswordCard";
export function AccountCandidate(){
 const {session}=useWorkspace();
 const labels={admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"};
 return <><PageHeader title="Mano paskyra"/><section className="card-surface mb-5 space-y-2 p-5"><h2 className="text-lg font-semibold">Mano paskyra</h2><p>{session.user.displayName}</p>{session.user.email!=="cloudflare-admin@sa.invalid"&&<p className="text-sm text-muted-foreground">{session.user.email}</p>}<p className="text-sm">{session.role==="manager"&&session.director?"Direktorė":labels[session.role]} · {session.organization.name}</p></section><SelfPasswordCard/><DisplaySettings/>{(session.privateVehicles===true||companyInventoryCanNotify(session)||["view","edit"].includes(session.permissions.messages))&&<div className="mb-5"><PushDeviceSettings/></div>}<div className="mt-5"><PwaUpdateCard/></div>{session.role==="admin"&&<Link to="/paskyru-valdymas" className="mt-4 inline-block text-sm font-semibold text-primary underline">Paskyrų valdymas</Link>}</>;
}

export function AccountAdministrationCandidate(){const {session}=useWorkspace();return session.role==="admin"?<CoreDataGate><PageHeader title="Paskyrų valdymas"/><AccountManagementCandidate/></CoreDataGate>:<p role="alert">Prieiga nesuteikta.</p>;}
