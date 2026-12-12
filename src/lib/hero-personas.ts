export const HERO_PERSONAS = [
  {
    id: "ops",
    kind: "ops",
    label: "Cohabs Ops",
    subtitle: "Employee",
    memberId: null,
    cityId: null,
    houseId: null,
    roomId: null,
  },
  {
    id: "ines",
    kind: "member",
    label: "Ines García",
    subtitle: "Olavide 12 · Rm #35 · Leaving",
    memberId: "usr_01598",
    cityId: "cty_mad",
    houseId: "hse_022",
    roomId: "rom_0490",
  },
  {
    id: "chiara",
    kind: "member",
    label: "Chiara Dubois",
    subtitle: "Olavide 12 · Rm #18 · Housemate",
    memberId: "usr_01553",
    cityId: "cty_mad",
    houseId: "hse_022",
    roomId: "rom_0473",
  },
  {
    id: "emma",
    kind: "newcomer",
    label: "Emma Dupont",
    subtitle: "Madrid Newcomer",
    memberId: "usr_02196",
    cityId: "cty_mad",
    houseId: null,
    roomId: null,
  },
] as const;

export type HeroPersona = (typeof HERO_PERSONAS)[number];
