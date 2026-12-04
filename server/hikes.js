import hikes from './trips.json';

export const hikesById = new Map(hikes.map((hike) => [hike.id, hike]));
export const summaries = hikes.map(({ id, name, region, difficulty, distance, price, capacity, description }) => ({
  id, name, region, difficulty, distance, price, capacity, description
}));
