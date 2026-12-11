import { createContext } from 'react';

// What a person reads about a failure, given by the application: the package knows no HTTP client and
// no refusal's code (D178), so the application that renders it says how one of its errors reads — the
// dashboard's and the control panel's say it by their bundle's sentence for the API's code.
export type ErrorSentence = (error: unknown) => string;

// Without an application's: the error's own message, or the value as text.
export const plainErrorSentence: ErrorSentence = (error) =>
  error instanceof Error ? error.message : String(error);

// Given once, by the application's providers (<ErrorSentenceContext value={…}>), and read by
// ErrorNotice, which every failure on screen goes through.
export const ErrorSentenceContext = createContext<ErrorSentence>(plainErrorSentence);
