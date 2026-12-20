import { Injectable } from '@nestjs/common';
import { isIP } from 'node:net';
import type { DestinationRefusal } from '../../protocol/sandbox/sandbox.types';
import { CLIENT_HELLO_MAX_BYTES, HIDDEN_NAME_EXTENSIONS, TLS } from '../egress.constants';
import type { ClientHelloReading } from '../egress.types';

// The server name a tunnel's TLS asks for (D133), read in the ClientHello its client sends first — the
// one part of TLS sent in the clear —, never decrypted: a tunnel opened to one host whose TLS asks for
// another is a code host reached behind an address the proxy admitted (a registry sharing its
// addresses, a CDN serving it by name). A ClientHello whose server name is not the tunnel's host — none
// for a host named, or a name hidden by Encrypted Client Hello —, or that cannot be read, is refused;
// bytes that are no TLS handshake go on, the host's address checked.
@Injectable()
export class ServerNameUtils {
  // What the first bytes of a tunnel are, as far as they go.
  readingOf(bytes: Buffer): ClientHelloReading {
    if (bytes.length === 0) {
      return { kind: 'more' };
    }
    if (bytes[0] !== TLS.handshake) {
      return { kind: 'other' };
    }
    if (bytes.length < TLS.recordHeader) {
      return { kind: 'more' };
    }
    const end = TLS.recordHeader + bytes.readUInt16BE(3);
    if (end > CLIENT_HELLO_MAX_BYTES) {
      return { kind: 'broken' };
    }
    return bytes.length < end
      ? { kind: 'more' }
      : this.helloOf(bytes.subarray(TLS.recordHeader, end));
  }

  // The refusal of a tunnel by what its client sent first: a server name that is not its host — an
  // address has none —, or a handshake that cannot be read. Null: it goes on.
  refusalOf(reading: ClientHelloReading, host: string): DestinationRefusal | null {
    const expected = isIP(host) === 0 ? host : null;
    const refused: Record<ClientHelloReading['kind'], boolean> = {
      more: true,
      other: false,
      broken: true,
      hello: reading.kind === 'hello' && reading.serverName !== expected,
    };
    return refused[reading.kind] ? 'unreachable_host' : null;
  }

  // A handshake record whole: a ClientHello in it whole, its server name read. A ClientHello cut over
  // two records, which no client of a session sends, cannot be read.
  private helloOf(record: Buffer): ClientHelloReading {
    try {
      return this.parsedHelloOf(record);
    } catch (error: unknown) {
      if (error instanceof RangeError) {
        return { kind: 'broken' };
      }
      throw error;
    }
  }

  // A ClientHello's fields in order (RFC 8446 §4.1.2): its version and random, then the session's
  // id, the cipher suites and the compressions, each after its length, then its extensions.
  private parsedHelloOf(record: Buffer): ClientHelloReading {
    if (record[0] !== TLS.clientHello) {
      return { kind: 'broken' };
    }
    const end = 4 + record.readUIntBE(1, 3);
    if (end > record.length) {
      return { kind: 'broken' };
    }
    let at = 4 + 2 + 32;
    at += 1 + record.readUInt8(at);
    at += 2 + record.readUInt16BE(at);
    at += 1 + record.readUInt8(at);
    if (at === end) {
      return { kind: 'hello', serverName: null };
    }
    const extensionsEnd = at + 2 + record.readUInt16BE(at);
    if (extensionsEnd > end) {
      return { kind: 'broken' };
    }
    return this.serverNameIn(record.subarray(at + 2, extensionsEnd));
  }

  // The extensions, each its type and its length, read to their end: the server name's holds a list,
  // its first a host name, written as a destination is — lower case, no dot at its end; none: no
  // server name. One that hides the name the host is asked for (HIDDEN_NAME_EXTENSIONS) cannot be read.
  private serverNameIn(extensions: Buffer): ClientHelloReading {
    let at = 0;
    let reading: ClientHelloReading = { kind: 'hello', serverName: null };
    while (at < extensions.length) {
      const type = extensions.readUInt16BE(at);
      const length = extensions.readUInt16BE(at + 2);
      if (HIDDEN_NAME_EXTENSIONS.includes(type)) {
        return { kind: 'broken' };
      }
      if (type === TLS.serverNameExtension) {
        reading = this.hostNameIn(extensions.subarray(at + 4, at + 4 + length));
      }
      at += 4 + length;
    }
    return at === extensions.length ? reading : { kind: 'broken' };
  }

  private hostNameIn(extension: Buffer): ClientHelloReading {
    const kind = extension.readUInt8(2);
    const length = extension.readUInt16BE(3);
    if (kind !== TLS.hostName || 5 + length > extension.length) {
      return { kind: 'broken' };
    }
    const name = extension
      .toString('latin1', 5, 5 + length)
      .toLowerCase()
      .replace(/\.$/, '');
    return { kind: 'hello', serverName: name };
  }
}
