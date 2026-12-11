import { z } from 'zod';
import {
  addHumanActionShape,
  askQuestionsShape,
  askResolverQuestionsShape,
  claimErrorSignatureShape,
  claimTicketShape,
  draftIdShape,
  getPullRequestShape,
  listCiJobsShape,
  listPullRequestCommentsShape,
  readCiLogShape,
  recordPublishedShape,
  recordPublishErrorShape,
  reportCreatedTicketShape,
  saveAdrDraftShape,
  saveDomainTermShape,
  saveTicketDraftShape,
  updatePlanShape,
  updateTicketShape,
} from '@tillerly/contracts/mcp/mcp.validators';

// A JSON-RPC message of a session, as the Runner's relay sends it to /mcp (D94): a request with its
// id, or a notification without.
export const jsonRpcMessageSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string().min(1),
  params: z.record(z.string(), z.json()).optional(),
});

// The params of `initialize`: the protocol's version the client speaks.
export const initializeParamsSchema = z.object({ protocolVersion: z.string().optional() });

// The params of `tools/call`: the tool, and its arguments, which its own shape parses.
export const toolCallParamsSchema = z.object({
  name: z.string().min(1),
  arguments: z.record(z.string(), z.json()).default({}),
});

// What the fake answers on /mcp: a JSON-RPC answer, its result or its error.
export const jsonRpcAnswerSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number(), z.null()]),
  result: z.record(z.string(), z.json()).optional(),
  error: z.object({ code: z.number().int(), message: z.string() }).optional(),
});

// The arguments of each workflow tool, by the API's own shapes (mcp.validators of the API): the fake
// parses a call's arguments by them before it answers its example.
export const noArgumentsSchema = z.object({});
export const addHumanActionInputSchema = z.object(addHumanActionShape);
export const askQuestionsInputSchema = z.object(askQuestionsShape);
export const askResolverQuestionsInputSchema = z.object(askResolverQuestionsShape);
export const claimErrorSignatureInputSchema = z.object(claimErrorSignatureShape);
export const claimTicketInputSchema = z.object(claimTicketShape);
export const draftIdInputSchema = z.object(draftIdShape);
export const getPullRequestInputSchema = z.object(getPullRequestShape);
export const listCiJobsInputSchema = z.object(listCiJobsShape);
export const listPullRequestCommentsInputSchema = z.object(listPullRequestCommentsShape);
export const readCiLogInputSchema = z.object(readCiLogShape);
export const recordPublishedInputSchema = z.object(recordPublishedShape);
export const recordPublishErrorInputSchema = z.object(recordPublishErrorShape);
export const reportCreatedTicketInputSchema = z.object(reportCreatedTicketShape);
export const saveAdrDraftInputSchema = z.object(saveAdrDraftShape);
export const saveDomainTermInputSchema = z.object(saveDomainTermShape);
export const saveTicketDraftInputSchema = z.object(saveTicketDraftShape);
export const updatePlanInputSchema = z.object(updatePlanShape);
export const updateTicketInputSchema = z.object(updateTicketShape);
