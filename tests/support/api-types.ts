// Shapes of the JSON the APIs return, so specs get autocomplete and type errors instead of `any`.

export type HikeSummary = {
  id: string;
  name: string;
  difficulty: string;
  price: number;
  capacity: number;
  available: number;
};

export type Skill = { id: string; name: string; description: string; category: string };

export type Preset = { id: string; name: string; description: string; skills: string[] };
