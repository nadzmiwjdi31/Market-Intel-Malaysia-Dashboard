import type { IndustryId } from './types.ts';
/** Companies shipped with the desk. Any other Bursa ticker can be added from search when the server is running. */
export const TRACKED: Record<IndustryId, string[]> = {
  banking: ['MAYBANK', 'CIMB', 'PBBANK', 'RHBBANK', 'HLBANK'],
  construction: ['GAMUDA', 'IJM', 'SUNCON'],
  property: ['SUNWAY', 'SIMEPROP', 'SPSETIA', 'ECOWLD'],
  utilities: ['TENAGA', 'YTLPOWR', 'PETGAS', 'MALAKOF'],
  oilgas: ['PCHEM', 'DIALOG', 'PETDAG', 'ARMADA'],
  telecom: ['CDB', 'MAXIS', 'TM', 'AXIATA'],
  technology: ['INARI', 'VITROX', 'MPI', 'FRONTKN'],
  manufacturing: ['PMETAL', 'HARTA', 'TOPGLOV'],
  automotive: ['SIME', 'BAUTO', 'MBMR', 'DRBHCOM'],
  healthcare: ['IHH', 'KPJ', 'SUNMED'],
  plantation: ['SDG', 'IOICORP', 'KLK'],
  consumer: ['NESTLE', 'QL', 'MRDIY', '99SMART'],
  logistics: ['MISC', 'WPRTS', 'TASCO'],
  tourism: ['GENTING', 'GENM', 'AAGB', 'CAPITALA'],
};
export const industryOf = (t: string) => (Object.keys(TRACKED) as IndustryId[]).find(k => TRACKED[k].includes(t));
