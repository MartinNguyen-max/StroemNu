/**
 * Netselskaber og hvilke tariffer i DatahubPricelist der gælder for en almindelig husstand (C-kunde).
 *
 * Koderne er fundet ved gennemgang af datasættet 4. december 2026 og kontrolleres mod Strømligning
 * med `npm run validate:prices`. Se docs/03-prisberegning.md.
 *
 * `id` er det samme id som Strømligning bruger, så opslag på postnummer kan oversættes direkte.
 */

export type PriceArea = 'DK1' | 'DK2';

export type TariffStatus =
  /** Koder fundet og kontrolleret mod Strømligning. */
  | 'verified'
  /** Koder fundet, men endnu ikke kontrolleret. */
  | 'unverified'
  /** Ingen gyldig tarif fundet i datasættet – prisen vises uden nettarif. */
  | 'missing';

export interface GridCompany {
  id: string;
  name: string;
  area: PriceArea;
  gln: string;
  /** ChargeTypeCodes der lægges sammen (fx tarif + rabat). */
  codes: string[];
  status: TariffStatus;
}

export const GRID_COMPANIES: readonly GridCompany[] = [
  {
    id: 'aal_el-net_c',
    name: 'Aal El-Net',
    area: 'DK1',
    gln: '5790001095451',
    // C-tarif + "Transport - Overordnet net" (+ dens rabatrække). Fundet ved kontrol 4/12-2026.
    codes: ['AAL-NT-05', 'AAL-NT-12', 'AAL-NTR11'],
    status: 'unverified',
  },
  {
    id: 'cerius_c',
    name: 'Cerius',
    area: 'DK2',
    gln: '5790000705184',
    codes: ['30TR_C_ET', '30RE_C_ET'],
    status: 'verified',
  },
  {
    id: 'dinel_c',
    name: 'Dinel',
    area: 'DK1',
    gln: '5790000610099',
    codes: ['TCL<100_02'],
    status: 'verified',
  },
  {
    id: 'el-net_kongerslev',
    name: 'El-net Kongerslev (N1 - 016)',
    area: 'DK1',
    gln: '5790002502699',
    codes: ['C-Tarif'],
    status: 'verified',
  },
  {
    id: 'elektrus_c',
    name: 'Elektrus',
    area: 'DK2',
    gln: '5790000836239',
    codes: ['6000091'],
    status: 'verified',
  },
  {
    id: 'elinor',
    name: 'Elinord',
    area: 'DK1',
    gln: '5790001095277',
    codes: ['43300'],
    status: 'verified',
  },
  {
    id: 'elnet_midt_c',
    name: 'Elnet Midt',
    area: 'DK1',
    gln: '5790001100520',
    codes: ['T3001'],
    status: 'verified',
  },
  {
    id: 'flow_elnet',
    name: 'FLOW Elnet',
    area: 'DK1',
    gln: '5790000392551',
    codes: ['FE1 NT-01'],
    status: 'verified',
  },
  {
    id: 'forsyning_elnet',
    name: 'Forsyning Elnet',
    area: 'DK1',
    gln: '5790001088309',
    codes: ['STR-NT-03', 'STR-NT-02'],
    status: 'verified',
  },
  {
    id: 'gev_elnet_c',
    name: 'Grindsted Elnet',
    area: 'DK1',
    gln: '5790000681105',
    codes: ['GEV-NT-01'],
    status: 'verified',
  },
  {
    id: 'hammel_elforsyning_net_as',
    name: 'Hammel Elforsyning Net',
    area: 'DK1',
    gln: '5790001090166',
    codes: ['C-Tarif'],
    status: 'verified',
  },
  {
    id: 'hjerting_transformatorforening',
    name: 'Hjerting Transformatorforening',
    area: 'DK1',
    gln: '5790001095376',
    codes: ['C-Tarif'],
    status: 'verified',
  },
  {
    id: 'hurup_elvrk_net_c',
    name: 'Hurup Elværk Net',
    area: 'DK1',
    gln: '5790000610839',
    codes: ['HEV-NT-01T'],
    status: 'verified',
  },
  {
    id: 'ikast_el_net_as_c',
    name: 'Ikast El Net',
    area: 'DK1',
    gln: '5790000682102',
    codes: ['IEV-NT-01'],
    status: 'verified',
  },
  {
    id: 'kimbrer_c',
    name: 'Kimbrer Elnet',
    area: 'DK1',
    gln: '5790001095239',
    codes: ['C-Tarif'],
    status: 'verified',
  },
  {
    id: 'konstant_c',
    name: 'Konstant (151)',
    area: 'DK1',
    gln: '5790000704842',
    codes: ['C_FBTNTR_B', 'C_FBTNTR_R'],
    status: 'verified',
  },
  {
    id: 'konstant_c_245',
    name: 'Konstant (245)',
    area: 'DK1',
    gln: '5790000683345',
    codes: ['C_FBTNTR_B', 'C_FBTNTR_R'],
    status: 'verified',
  },
  {
    id: 'l-net',
    name: 'L-Net',
    area: 'DK1',
    gln: '5790001090111',
    codes: ['3000'],
    status: 'verified',
  },
  {
    id: 'laesoe_elnet_c',
    name: 'Læsø Elnet',
    area: 'DK1',
    gln: '5790001103460',
    // C-tarif + "Nettarif - Energinet" (videreført fra Energinet siden 1/11-2026). Fundet ved kontrol 4/12-2026.
    codes: ['43100', '43200'],
    status: 'unverified',
  },
  {
    id: 'midtfyns_c',
    name: 'Midtfyns Elforsyning',
    area: 'DK1',
    gln: '5790001089023',
    codes: ['TNT15000'],
    status: 'verified',
  },
  {
    id: 'n1_344',
    name: 'N1 (344)',
    area: 'DK1',
    gln: '5790000611003',
    codes: ['T-C-F-T-TD'],
    status: 'verified',
  },
  {
    id: 'n1_c',
    name: 'N1 (131)',
    area: 'DK1',
    gln: '5790001089030',
    codes: ['CD'],
    status: 'verified',
  },
  {
    id: 'netselskabet_elvaerk_331_c',
    name: 'Netselskabet Elværk',
    area: 'DK1',
    gln: '5790000681358',
    codes: ['5NCFF', '5RCFF'],
    status: 'verified',
  },
  { id: 'nke-elnet', name: 'NKE-Elnet', area: 'DK2', gln: '', codes: [], status: 'missing' },
  {
    id: 'noe_net',
    name: 'NOE Net',
    area: 'DK1',
    gln: '5790000395620',
    codes: ['30030'],
    status: 'verified',
  },
  {
    id: 'nord_energi_net',
    name: 'Nord Energi Net',
    area: 'DK1',
    gln: '5790000610877',
    codes: ['TAC'],
    status: 'verified',
  },
  {
    id: 'radius_c',
    name: 'Radius',
    area: 'DK2',
    gln: '5790000705689',
    codes: ['DT_C_01'],
    status: 'verified',
  },
  {
    id: 'rah_c',
    name: 'RAH Net',
    area: 'DK1',
    gln: '5790000681327',
    codes: ['RAH-C'],
    status: 'verified',
  },
  {
    id: 'ravdex',
    name: 'Ravdex',
    area: 'DK1',
    gln: '5790000836727',
    codes: ['NT-C'],
    status: 'unverified',
  },
  {
    id: 'sunds_net',
    name: 'Sunds Net',
    area: 'DK1',
    gln: '5790001095444',
    codes: ['SEF-NT-05', 'SEF-NT-05R'],
    status: 'unverified',
  },
  {
    id: 'tarm_elværk_net_as',
    name: 'Tarm Elværk Net',
    area: 'DK1',
    gln: '5790000706419',
    codes: ['TEV-NT-01T', 'TEV-NT-01R'],
    status: 'unverified',
  },
  {
    id: 'trefor_el-net_c',
    name: 'TREFOR El-net',
    area: 'DK1',
    gln: '5790000392261',
    codes: ['C'],
    status: 'unverified',
  },
  {
    id: 'trefor_el-net_oest_c',
    name: 'TREFOR El-net Øst',
    area: 'DK2',
    gln: '5790000706686',
    codes: ['46'],
    status: 'unverified',
  },
  {
    id: 'veksel',
    name: 'Veksel',
    area: 'DK1',
    gln: '5790001088217',
    codes: ['NT-01'],
    status: 'unverified',
  },
  {
    id: 'videbaek_elnet_c',
    name: 'Videbæk Elnet',
    area: 'DK1',
    gln: '',
    codes: [],
    status: 'missing',
  },
  {
    id: 'vores_elnet',
    name: 'Vores Elnet',
    area: 'DK1',
    gln: '5790000610976',
    codes: ['TNT1009'],
    status: 'unverified',
  },
  {
    id: 'zeanet',
    name: 'Zeanet',
    area: 'DK2',
    gln: '5790001089375',
    codes: ['43110'],
    status: 'unverified',
  },
];

const byId = new Map(GRID_COMPANIES.map((c) => [c.id, c]));

export function findGridCompany(id: string): GridCompany | undefined {
  return byId.get(id);
}

/** Energinets egne tariffer og elafgiften – ens for alle husstande. */
export const ENERGINET_GLN = '5790000432752';
export const ENERGINET_CODES = {
  transmission: '40000',
  system: '41000',
  electricityTax: 'EA-001',
} as const;
