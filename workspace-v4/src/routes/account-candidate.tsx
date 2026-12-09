import {CoreDataGate} from "@/lib/core-data";
import {useWorkspace} from "@/lib/workspace";
import {AccountManagementCandidate} from "@/components/app/AccountManagementCandidate";
import {PushDeviceSettings} from "@/components/app/PushDeviceSettings";
import {DisplaySettings} from "@/components/app/DisplaySettings";
import {PageHeader} from "@/components/app/ui-bits";
export function AccountCandidate(){
 const {session}=useWorkspace();
 const labels={admin:"Administratorius",manager:"Vadybininkas",worker:"Darbuotojas"};
 return <><PageHeader title="Paskyra"/><section className="card-surface mb-5 space-y-2 p-5"><h2 className="text-lg font-semibold">Mano paskyra</h2><p>{session.user.displayName}</p>{session.user.email!=="cloudflare-admin@sa.invalid"&&<p className="text-sm text-muted-foreground">{session.user.email}</p>}<p className="text-sm">{labels[session.role]} · {session.organization.name}</p><p className="text-xs text-muted-foreground">Slaptažodžio atkūrimo nuorodą gali suteikti administratorius.</p></section><DisplaySettings/>{(session.privateVehicles===true||["view","edit"].includes(session.permissions.messages))&&<div className="mb-5"><PushDeviceSettings/></div>}{session.role==="admin"&&<CoreDataGate><AccountManagementCandidate/></CoreDataGate>}</>;
}
