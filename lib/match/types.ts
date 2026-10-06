/**
 * @file Core types for the deterministic matcher.
 * Strengths are exact rationals (bigint), never floats. A Composition is what both a
 * catalogue row and a user-confirmed strip reduce to; matching is equality on it.
 */

/** Exact rational number in lowest terms with a positive denominator. */
export interface Rational {
  readonly num: bigint;
  readonly den: bigint;
}

/** Physical dimension of a strength; values never convert across dimensions. */
export type Dimension = "mass" | "iu" | "units" | "percent_ww" | "percent_wv" | "percent_vv";

/**
 * One strength value in its canonical unit: mass in mg, IU, units, or percent.
 * Whether it is a total or a per-ml concentration is given by its slot in StrengthSet;
 * concentrations are always normalised to 1 ml ("125mg/5ml" is 25 mg per ml).
 */
export interface Strength {
  readonly dim: Dimension;
  readonly amount: Rational;
}

/**
 * The strength statements of one component. A row may state a total amount, a
 * concentration per ml, or both ("100mg (6mg/ml)"); a one-sided statement never
 * equals a two-sided one (STRENGTH_BASIS_DIFFERS).
 */
export interface StrengthSet {
  readonly total: Strength | null;
  readonly perMl: Strength | null;
}

/** Release type classes. Each class is distinct; no cross-class equivalence ships. */
export enum ReleaseType {
  IR = "IR",
  SR = "SR",
  ER = "ER",
  PR = "PR",
  CR = "CR",
  MR = "MR",
  DR_GR = "DR_GR",
}

/** Canonical dosage forms (vocabulary in vocab/dosage-forms.json). */
export enum DosageForm {
  Tablet = "tablet",
  DispersibleTablet = "dispersible_tablet",
  ChewableTablet = "chewable_tablet",
  OrallyDisintegrating = "orally_disintegrating",
  OrallyDisintegratingFilm = "orally_disintegrating_film",
  EffervescentTablet = "effervescent_tablet",
  Capsule = "capsule",
  SoftGelatinCapsule = "soft_gelatin_capsule",
  DryPowderCapsule = "dry_powder_capsule",
  Syrup = "syrup",
  DrySyrup = "dry_syrup",
  OralSuspension = "oral_suspension",
  OralSolution = "oral_solution",
  OralDrops = "oral_drops",
  EyeDrops = "eye_drops",
  EarDrops = "ear_drops",
  EyeOintment = "eye_ointment",
  Injection = "injection",
  Infusion = "infusion",
  Cream = "cream",
  Gel = "gel",
  Ointment = "ointment",
  Lotion = "lotion",
  Spray = "spray",
  NasalSpray = "nasal_spray",
  InhalerMdi = "inhaler_mdi",
  Respules = "respules",
  TransdermalPatch = "transdermal_patch",
  Suppository = "suppository",
  Shampoo = "shampoo",
  Facewash = "facewash",
  Powder = "powder",
  DustingPowder = "dusting_powder",
  InhalationPowder = "inhalation_powder",
  VaginalTablet = "vaginal_tablet",
  VaginalGel = "vaginal_gel",
  SublingualTablet = "sublingual_tablet",
}

/** How a strength value relates to the molecule. */
export type StrengthBasis = "as_labelled" | "base_eq" | "elemental";

/** One active ingredient. `molecule` and `saltForm` are canonical lower-case keys. */
export interface Component {
  readonly molecule: string;
  readonly saltForm: string | null;
  readonly strength: StrengthSet;
  readonly release: ReleaseType;
  readonly basis: StrengthBasis;
}

/** A complete composition: what must be identical for a match. */
export interface Composition {
  readonly components: readonly Component[];
  readonly dosageForm: DosageForm;
  readonly filmCoated: boolean;
  readonly release: ReleaseType;
}

/** Grammar form a catalogue name was parsed with (counted in build-report.json). */
export type GrammarForm = "F1" | "F1b" | "F1c" | "F2" | "F2b" | "F3" | "F3b" | "F4" | "F8";

/** Reasons a catalogue row is excluded from matching. */
export enum NotParseableReason {
  SurgicalGroup = "SURGICAL_GROUP",
  NoStrength = "NO_STRENGTH",
  UnitMissing = "UNIT_MISSING",
  ValueCountMismatch = "VALUE_COUNT_MISMATCH",
  PercentBasisMissing = "PERCENT_BASIS_MISSING",
  Kit = "KIT",
  MultivitaminWithoutStrengths = "MULTIVITAMIN_WITHOUT_STRENGTHS",
  UnknownDosageForm = "UNKNOWN_DOSAGE_FORM",
  MultipleDosageForms = "MULTIPLE_DOSAGE_FORMS",
  UnknownParen = "UNKNOWN_PAREN",
  UnknownUnit = "UNKNOWN_UNIT",
  ComponentWithoutName = "COMPONENT_WITHOUT_NAME",
  ComponentWithoutStrength = "COMPONENT_WITHOUT_STRENGTH",
  ConflictingRelease = "CONFLICTING_RELEASE",
  UnsupportedSyntax = "UNSUPPORTED_SYNTAX",
  NonMoleculeWord = "NON_MOLECULE_WORD",
  TrailingText = "TRAILING_TEXT",
  ImplausibleStrength = "IMPLAUSIBLE_STRENGTH",
  VolumeBasisMissing = "VOLUME_BASIS_MISSING",
  /** Salt strength and "eq. to" strength cannot both be right (see reading.ts bounds). */
  EqToInconsistent = "EQ_TO_INCONSISTENT",
  /** The salt strength was edited after the "eq. to" strength was last checked. */
  EqToUnchecked = "EQ_TO_UNCHECKED",
  /** The dosage form has not been chosen. */
  DosageFormMissing = "DOSAGE_FORM_MISSING",
}

/** Source fields of a catalogue row needed for matching and pricing. */
export interface CatalogueRow {
  readonly drugCode: number;
  readonly genericName: string;
  readonly groupName: string;
  readonly unitSize: string;
  readonly mrp: number;
}

/** A catalogue row with its parsed composition. */
export interface ParsedProduct {
  readonly kind: "parsed";
  readonly row: CatalogueRow;
  readonly form: GrammarForm;
  readonly composition: Composition;
}

/** A catalogue row that could not be parsed; never matched. */
export interface NotParseable {
  readonly kind: "not_parseable";
  readonly row: CatalogueRow;
  readonly reason: NotParseableReason;
  readonly detail: string;
}

/** Why a candidate with the same molecules is not identical (first difference found). */
export enum NoMatchReason {
  SaltFormUnspecified = "SALT_FORM_UNSPECIFIED",
  SaltFormDiffers = "SALT_FORM_DIFFERS",
  StrengthDiffers = "STRENGTH_DIFFERS",
  StrengthBasisDiffers = "STRENGTH_BASIS_DIFFERS",
  ReleaseDiffers = "RELEASE_DIFFERS",
  DosageFormDiffers = "DOSAGE_FORM_DIFFERS",
  ComponentSetDiffers = "COMPONENT_SET_DIFFERS",
  DimensionMismatch = "DIMENSION_MISMATCH",
}

/** Why a strip composition is not a valid query. */
export enum InvalidInputReason {
  CompositionNotPrinted = "COMPOSITION_NOT_PRINTED",
  NotAMedicinePack = "NOT_A_MEDICINE_PACK",
  EmptyComponents = "EMPTY_COMPONENTS",
  InvalidStrength = "INVALID_STRENGTH",
  UnknownUnit = "UNKNOWN_UNIT",
  UnknownDosageForm = "UNKNOWN_DOSAGE_FORM",
  UnknownRelease = "UNKNOWN_RELEASE",
  EqToMoleculeMismatch = "EQ_TO_MOLECULE_MISMATCH",
  MissingMolecule = "MISSING_MOLECULE",
  MoleculeTextInvalid = "MOLECULE_TEXT_INVALID",
  UnknownSaltForm = "UNKNOWN_SALT_FORM",
  DuplicateComponent = "DUPLICATE_COMPONENT",
  VolumeBasisMissing = "VOLUME_BASIS_MISSING",
  /** Salt strength and "eq. to" strength cannot both be right (see reading.ts bounds). */
  EqToInconsistent = "EQ_TO_INCONSISTENT",
  /** The salt strength was edited after the "eq. to" strength was last checked. */
  EqToUnchecked = "EQ_TO_UNCHECKED",
  /** The dosage form has not been chosen. */
  DosageFormMissing = "DOSAGE_FORM_MISSING",
}

/** Result of matching a confirmed composition against the catalogue. */
export type MatchResult =
  | { readonly status: "MATCH"; readonly products: readonly ParsedProduct[] }
  | {
      readonly status: "NO_SAFE_MATCH";
      readonly reason: NoMatchReason;
      readonly reasons: readonly NoMatchReason[];
    }
  | { readonly status: "NOT_IN_CATALOGUE" }
  /** The list has unparsed rows naming every molecule: cannot confirm; never a product. */
  | { readonly status: "CANNOT_VERIFY" }
  | { readonly status: "INVALID_INPUT"; readonly reason: InvalidInputReason; readonly detail: string };
