import { useQuery } from '@tanstack/react-query';
import { actorKeys } from '@/features/actors';
import { overviewKeys } from '@/features/overview';
import { builderKeys } from '@/features/builder';
import { workspaceKeys } from '@/features/workspace';
import { useWrite } from '@/lib/query/use-write';
import {
  checkConnector,
  createConnector,
  deleteConnector,
  deleteCredential,
  listConnectors,
  saveCredential,
  updateConnector,
  updateCredential,
} from './api';
import type { ConnectorSaves } from './connector-form';
import { connectorKeys } from './keys';

// The reads and writes of the connectors: the list, never polled, and each write — a connector, its
// credential, its test, its form saved part by part — reading again what it changes elsewhere.
//
// Edited by the member: read on mount and after a write, never polled.
export const useConnectors = () =>
  useQuery({ queryKey: connectorKeys.list, queryFn: listConnectors });

// A connector's health and its credential are alerts; the projects name the connectors they chose
// by role; the Builder reads the tickets with the credential of the connector of each site.
const connectorWrite = () => [
  connectorKeys.all,
  actorKeys.all,
  overviewKeys.all,
  builderKeys.projectTicketViews,
  workspaceKeys.all,
];

export const useCreateConnector = () => useWrite(createConnector, connectorWrite());

export const useUpdateConnector = () => useWrite(updateConnector, connectorWrite());

export const useDeleteConnector = () => useWrite(deleteConnector, connectorWrite());

export const useCheckConnector = () => useWrite(checkConnector, connectorWrite());

export const useDeleteCredential = () => useWrite(deleteCredential, connectorWrite());

// The parts of a connector's form that changed, written in order: the connector first — a
// credential is tested on its new address —, then its credential stored or replaced, else its
// expiry alone. A part that fails stops the ones after it.
const saveConnectorForm = async ({ id, saves }: { id: string; saves: ConnectorSaves }) => {
  if (saves.connector !== null) {
    await updateConnector({ id, body: saves.connector });
  }
  if (saves.credential !== null) {
    await saveCredential({ id, body: saves.credential });
  }
  if (saves.expiry !== null) {
    await updateCredential({ id, body: saves.expiry });
  }
};

export const useSaveConnectorForm = () => useWrite(saveConnectorForm, connectorWrite());
