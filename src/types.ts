export type BlockId = 'radar' | 'max' | 'player' | 'table' | 'carta' | 'antidoto';

export type MapMode = 'ir' | 'sat';

export type CmsTab = 'texts' | 'exp' | 'media' | 'order' | 'backup';

export type ExpedienteStatus = 'ACTIVO' | 'PRÓXIMAMENTE' | 'CLASIFICADO';

export type ExpedienteFolder = 'A' | 'B';

export interface Expediente {
  code: string;
  folder: ExpedienteFolder;
  status: ExpedienteStatus;
  duration: string;
  loss: number;
  title: string;
  summary: string;
}

export interface CityStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
  temp: number;
  hum: number;
  feel: number;
  rainProb: number;
}

export interface WeatherReading {
  temp: number;
  hum: number;
  feel: number;
  rainProb: number;
}

export interface WeatherDiagnosis {
  alert: string;
  status: string;
  loss: number;
}

export interface PortalTexts {
  headerSubtitle: string;
  marquee: string;
  sideMenuTitle: string;
  sideNav1: string;
  sideNav2: string;
  sideNav3: string;
  sideNav4: string;
  sideNav5: string;
  sideNav6: string;
  sideAdsTitle: string;
  ad1Header: string;
  ad1BigTitle: string;
  ad1Sub: string;
  ad1Cta: string;
  ad1Footer: string;
  ad2Header: string;
  ad2Title: string;
  ad2Sub: string;
  ad2Cta: string;
  mapCaption: string;
  maxWelcomeTitle: string;
  maxWelcomeBody: string;
  maxWelcomeSig: string;
  playerBlockTitle: string;
  wmpBarPrefix: string;
  wmpChyronText: string;
  tableTitle: string;
  tableHint: string;
  thCity: string;
  thTemp: string;
  thFeel: string;
  thHum: string;
  thLoss: string;
  thStatus: string;
  cartaStamp: string;
  cartaTitle: string;
  cartaBody: string;
  cartaSignature: string;
  calcTitle: string;
  calcHoursLabel: string;
  calcIntLabel: string;
  calcOutLoss: string;
  calcOutDose: string;
  antidoteTitle: string;
  antidotePitch: string;
  elec1Name: string;
  elec1Desc: string;
  elec2Name: string;
  elec2Desc: string;
  elec3Name: string;
  elec3Desc: string;
  elec4Name: string;
  elec4Desc: string;
  cont1Title: string;
  cont1Desc: string;
  cont2Title: string;
  cont2Desc: string;
  footerCopy: string;
  footerNote: string;
  counterLabel: string;
  counterValue: string;
  fanBtnLabel: string;
  badge1: string;
  badge2: string;
  badge3: string;
}

export type TextKey = keyof PortalTexts;

export interface PortalState {
  order: BlockId[];
  visible: Record<BlockId, boolean>;
  activeCityId: string;
  mapMode: MapMode;
  logoRemoveWhite: boolean;
  expedientes: Expediente[];
  texts: PortalTexts;
}

export interface VersionSnapshot {
  id: string;
  name: string;
  note: string;
  createdAt: string;
  state: PortalState;
}

export interface MediaRecord {
  name: string;
  type: string;
  size: number;
  updatedAt: string;
  blob: Blob;
  objectUrl?: string;
}

export type MediaRegistry = Record<string, MediaRecord>;
