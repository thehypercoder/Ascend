// What someone else than the first user of Ascend can choose: goal, place, days, focus, own workouts and own exercises.
// Kept in state.own. A profile without it uses the standard plan in plan.js, unchanged.
export const GOALS = {
  ripped: { name: 'Big and ripped', text: 'Build muscle while your abs come out. You eat about what you burn, with plenty of protein.', phase: 'recomp', why: 'You eat about what you burn, so new muscle comes without much fat.' },
  muscle: { name: 'Get bigger', text: 'Put on size as the first priority. You eat a little more than you burn.', phase: 'gain', why: 'You eat a little more than you burn, which gives your body something to build with.' },
  lean: { name: 'Lose fat', text: 'Get leaner and keep your muscle. You eat less, but keep lifting heavy.', phase: 'cut', why: 'You eat less than you burn. Heavy lifting and protein tell your body to keep its muscle.' },
  strong: { name: 'Get stronger', text: 'Lift more weight. Big gym lifts like presses and rows get heavier, with fewer reps and longer rests.', phase: 'recomp', why: 'Big gym lifts like presses and rows are heavy: fewer reps, more weight and a longer rest.' },
  fit: { name: 'Feel fit', text: 'Look and feel better without living in the gym. Shorter workouts, at most 3 sets of each exercise.', phase: 'recomp', why: 'At most 3 sets of each exercise, so a workout stays short and you keep coming back.' },
};
export const LEVELS = { new: { name: 'I am new to it', text: 'Fewer sets, so you learn the moves and recover' }, some: { name: 'I have trained before', text: 'The full number of sets' } };
export const PLACES = { gym: { name: 'At a gym', text: 'Dumbbells, cables and machines' }, home: { name: 'At home', text: 'Dumbbells, a mat and your own weight' } };
export const FOCUS = { Chest: ['upper_chest'], Back: ['lats'], Shoulders: ['side_delts'], Arms: ['biceps', 'triceps'], Abs: ['abs'] };
/** Which workouts fit in 1 to 6 days. Six is the standard week; with fewer days the ones that cover the most come first. */
const SPLIT = {
  gym: [['torso'], ['torso', 'arms'], ['torso', 'delts', 'guns'], ['push', 'pull', 'delts', 'guns'], ['push', 'pull', 'delts', 'guns', 'torso'], ['push', 'pull', 'delts', 'guns', 'torso', 'arms']],
  home: [['home'], ['home_push', 'home_pull'], ['home_push', 'home_pull', 'home'], ['home_push', 'home_pull', 'home_push', 'home_pull'], ['home_push', 'home_pull', 'home', 'home_push', 'home_pull'], ['home_push', 'home_pull', 'home', 'home_push', 'home_pull', 'home']],
};
/** A week for these days. days: seven times true or false, Monday first. */
export function weekFor(place, days) { const n = days.filter(Boolean).length, list = SPLIT[place][Math.min(6, n) - 1] || []; let i = 0; return days.map((on) => (on ? list[i++] || null : null)); }
/** Someone's own choices, or null when they use the standard plan. */
export const ownPlan = (s) => (s?.own && !s.own.setup && !s.own.off ? s.own : null);
/** The body areas that get an extra set. */
export const focusAreas = (own) => (own?.focus || []).flatMap((f) => FOCUS[f] || []);

const LEG = ['rectus_femoris', 'vastus_lateralis', 'vastus_medialis', 'gluteus_maximus', 'biceps_femoris_long_head', 'semitendinosus'];
/** Muscle groups for an exercise you add yourself, and the muscles that light up. */
export const MUSCLES = {
  Chest: ['pectoralis_major_sternocostal', 'pectoralis_major_clavicular'], Back: ['latissimus_dorsi', 'trapezius_middle', 'rhomboid_major'], Shoulders: ['deltoid_lateral', 'deltoid_anterior', 'deltoid_posterior'],
  Arms: ['biceps_brachii_long_head', 'biceps_brachii_short_head', 'triceps_brachii_long_head', 'triceps_brachii_lateral_head'], Abs: ['rectus_abdominis', 'external_oblique'], Legs: LEG, Cardio: [],
};
/** The full record of an exercise someone added: it has no 3D movement, so the muscles light up instead. */
export const exerciseOf = ({ name, group, body, time }) => ({ name, group, own: true, station: { name: 'Your own exercise', sure: true }, primary: MUSCLES[group] || [], secondary: [], cues: [], step: body || time ? 0 : 2.5, ...(body || time ? { bodyweight: true } : {}), ...(time ? { unit: 's' } : {}) });
