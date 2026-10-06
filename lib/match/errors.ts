/**
 * @file Typed errors raised by the matcher library.
 * Parsing functions return NotParseable values for bad data instead of throwing; these
 * errors signal programming or configuration faults (bad vocabulary, corrupt catalogue).
 */
import { DawaSaathiError } from "../errors";

/** The catalogue file is missing, malformed or of an unsupported version. */
export class CatalogueError extends DawaSaathiError {}

/** A value that must parse (for example a decimal literal in code) did not. */
export class ParseError extends DawaSaathiError {}

/** A matcher input violates the type contract (not a user-data problem). */
export class MatchInputError extends DawaSaathiError {}

/** A vocabulary file failed schema validation or contains conflicting entries. */
export class VocabularyError extends DawaSaathiError {}
