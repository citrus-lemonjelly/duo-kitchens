// Courses: tags for the recipe book (appetizers, entrées, sides, desserts, drinks). They live in the
// book only, keyed by dish, so envelope nights carry on as dinners. A stamped dinner counts as an
// entrée until someone tags it otherwise, and a dish tagged without "Entrée" stays out of the envelope.

export type Course = 'appetizer' | 'entree' | 'side' | 'dessert' | 'drink';

export const COURSES: ReadonlyArray<{ id: Course; label: string; plural: string }> = [
  { id: 'appetizer', label: 'Appetizer', plural: 'Appetizers' },
  { id: 'entree', label: 'Entrée', plural: 'Entrées' },
  { id: 'side', label: 'Side', plural: 'Sides' },
  { id: 'dessert', label: 'Dessert', plural: 'Desserts' },
  { id: 'drink', label: 'Drink', plural: 'Drinks' },
];

/** Dish key ("cuisine|recipe", as the book makes it) → its courses. */
export type CourseTags = Record<string, Course[]>;

export const isCourse = (v: unknown): v is Course => COURSES.some((c) => c.id === v);

/** Known courses only, each once, in menu order. */
export function cleanCourses(v: unknown): Course[] {
  const arr = Array.isArray(v) ? v : [];
  return COURSES.map((c) => c.id).filter((id) => arr.includes(id));
}

/** A dish's courses: what you tagged, or entrée for a stamped dinner nobody has tagged yet. */
export function coursesOf(tags: CourseTags, key: string, cooked: boolean): Course[] {
  const t = tags[key];
  return t ? t : cooked ? ['entree'] : [];
}

/** Whether a dish belongs in the envelope: untagged, or tagged as an entrée. */
export const isDinner = (courses: Course[]) => !courses.length || courses.includes('entree');

export const courseLabel = (c: Course) => COURSES.find((x) => x.id === c)?.label ?? c;
