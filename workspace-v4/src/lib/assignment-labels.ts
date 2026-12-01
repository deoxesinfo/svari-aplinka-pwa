export const DAYS=["Pr","An","Tr","Kt","Pn","Št","Sk"] as const;
export const travelModes={self:"Vyksta savarankiškai",public:"Viešasis transportas",company:"Įmonės automobilis"} as const;
export const formatDays=(days:number[])=>days.map(d=>DAYS[d-1]).join(", ");
