/**
 * The codes the birth-detail validators return. They are identifiers, not UI
 * copy: screens render them through `birthFormErrorText` (utils), which is typed
 * as a `Record` over this union — adding a code here without localizing it is a
 * compile error. The values are kept exactly as first shipped so every existing
 * assertion and thrown message is unchanged.
 */

/** `validateBirthProfile` (Kundali). */
export type BirthProfileErrorCode =
  | 'Use YYYY-MM-DD'
  | 'Enter a valid date'
  | 'Use 24-hour HH:mm'
  | 'Choose an Indian city';

/** `validateGunaMilanPerson` and `validateNamkaranInput` (IST inputs). */
export type IstInputErrorCode = 'Use a valid YYYY-MM-DD date' | 'Use 24-hour HH:mm in IST';

export type BirthFormErrorCode = BirthProfileErrorCode | IstInputErrorCode;
