import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { AddPolicyRuleBody } from '@tillerly/contracts/policies/policies.types';
import { useQuery } from '@tanstack/react-query';
import type { WriteEffect } from '@/lib/query/effects';
import { useWrite } from '@/lib/query/use-write';
import {
  addCommandSecret,
  addPolicyRule,
  getConnectorTools,
  getPolicy,
  getRefusals,
  removeCommandSecret,
  removePolicyRule,
} from './api';
import { policiesKeys } from '@/lib/query/keys/policies';

// The reads and writes of Policies (D155): the member's Policy, what an agent's sessions were
// refused, a connector's tools, and the rules and the command secrets added or removed.
//
// Read when the page opens, never polled: only its member changes their Policy, from this page.
export const usePolicy = () => useQuery({ queryKey: policiesKeys.view, queryFn: getPolicy });

// What an agent's recent sessions were refused (D155): read when its tab opens, never polled.
export const useRefusals = (agent: ActorType) =>
  useQuery({ queryKey: policiesKeys.refusalsOf(agent), queryFn: () => getRefusals(agent) });

// A connector's tools, read from its server when its picker asks (D155): up to a few seconds, so
// read once per dialog and kept while it is open; nothing when no connector is chosen.
export const useConnectorTools = (connectorId: string) =>
  useQuery({
    queryKey: policiesKeys.connectorTools(connectorId),
    queryFn: () => getConnectorTools(connectorId),
    enabled: connectorId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
  });

// A line added or removed changes the Policy, and what is left to allow of what was refused.
const POLICY_WRITE: readonly WriteEffect[] = ['policies'];

// Several tools of one connector, each its rule, one after the other: a refusal stops the rest.
const addToolRules = async (bodies: readonly AddPolicyRuleBody[]): Promise<void> => {
  for (const body of bodies) {
    await addPolicyRule(body);
  }
};

// Those written before a refusal are kept: the Policy is read again, refused or not.
const POLICY_READ_AGAIN = () => [policiesKeys.view];

export const useAddPolicyRule = () => useWrite(addPolicyRule, POLICY_WRITE);

export const useAddToolRules = () =>
  useWrite(addToolRules, POLICY_WRITE, undefined, POLICY_READ_AGAIN);

export const useRemovePolicyRule = () => useWrite(removePolicyRule, POLICY_WRITE);

export const useAddCommandSecret = () => useWrite(addCommandSecret, POLICY_WRITE);

export const useRemoveCommandSecret = () => useWrite(removeCommandSecret, POLICY_WRITE);
