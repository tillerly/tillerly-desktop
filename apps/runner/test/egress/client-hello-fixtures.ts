import { createServer } from 'node:net';
import { connect } from 'node:tls';

// The first TLS record Node's TLS sends, its ClientHello asking for `servername` — none for an
// address —, as a client of a session would send it: read off a server that answers nothing.
export const clientHelloOf = (servername: string | undefined): Promise<Buffer> =>
  new Promise((resolve) => {
    let bytes = Buffer.alloc(0);
    const server = createServer((socket) => {
      socket.on('data', (chunk) => {
        bytes = Buffer.concat([bytes, chunk]);
        const whole = bytes.length >= 5 && bytes.length >= 5 + bytes.readUInt16BE(3);
        if (whole) {
          resolve(bytes);
          socket.destroy();
          server.close();
        }
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      // The server closes before answering: the client's failure is the test's to ignore.
      connect({ host: '127.0.0.1', port, servername, rejectUnauthorized: false }).on('error', () =>
        server.close(),
      );
    });
  });
