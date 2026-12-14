import { useQuery } from '@tanstack/react-query';
import type { WriteEffect } from '@/lib/query/effects';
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
import { connectorKeys } from '@/lib/query/keys/connectors';

// The reads and writes of the connectors: the list, never polled, and each write — a connector, its
// credential, its test, its form saved part by part — reading again what it changes elsewhere.
//
// Edited by the member: read on mount and after a write, never polled.
export const useConnectors = () =>
  useQuery({ queryKey: connectorKeys.list, queryFn: listConnectors });

// A connector's health and its credential are alerts; the projects name the connectors they chose
// by role; the Builder reads the tickets with the credential of the connector of each site.
const CONNECTOR_WRITE: readonly WriteEffect[] = ['connector'];

export const useCreateConnector = () => useWrite(createConnector, CONNECTOR_WRITE);

export const useUpdateConnector = () => useWrite(updateConnector, CONNECTOR_WRITE);

export const useDeleteConnector = () => useWrite(deleteConnector, CONNECTOR_WRITE);

export const useCheckConnector = () => useWrite(checkConnector, CONNECTOR_WRITE);

export const useDeleteCredential = () => useWrite(deleteCredential, CONNECTOR_WRITE);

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

export const useSaveConnectorForm = () => useWrite(saveConnectorForm, CONNECTOR_WRITE);
