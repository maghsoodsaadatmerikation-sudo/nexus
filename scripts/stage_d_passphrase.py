"""Read an optional owner-local OpenSSL passphrase without exposing it in argv."""

from contextlib import contextmanager
import getpass
import os
import warnings


def read_passphrase():
    # Fail without a controlling terminal. Never let getpass fall back to
    # visible input or consume the stream carrying encrypted backup bytes.
    with open("/dev/tty", "w", encoding="utf-8") as terminal, warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        try:
            return getpass.getpass("Local recovery key passphrase: ", stream=terminal)
        except (getpass.GetPassWarning, EOFError, KeyboardInterrupt):
            raise ValueError("local passphrase input unavailable") from None


@contextmanager
def passphrase_input(prompt):
    if not prompt:
        yield ["-passin", "pass:"], ()
        return

    password = read_passphrase().encode("utf-8")
    if len(password) > 511 or any(char in password for char in (b"\x00", b"\r", b"\n")):
        raise ValueError("invalid local key passphrase")
    reader, writer = os.pipe()
    try:
        try:
            if os.write(writer, password + b"\n") != len(password) + 1:
                raise OSError("could not transfer local passphrase")
        finally:
            os.close(writer)
        yield ["-passin", f"fd:{reader}"], (reader,)
    finally:
        os.close(reader)
