"""
Who signed a message with a Steem key.

Steem Keychain signs the SHA-256 of the text and returns 65 bytes in hex: a
recovery byte, then r and s. The public key of the signer is recovered from
the signature itself. No network here: comparing that key with the ones of an
account is up to steem_checker.
"""
from typing import Optional

from beemgraphenebase.account import PublicKey
from beemgraphenebase.ecdsasig import verify_message

SIGNATURE_BYTES = 65
# Recovery byte of a compressed key: 27 + 4 + (0..3)
RECOVERY_BYTES = range(31, 35)


def signer_public_key(message: str, signature_hex: str) -> Optional[str]:
    """The public key ("STM...") that signed message, None for a bad signature."""
    try:
        signature = bytes.fromhex(signature_hex)
    except ValueError:
        return None
    if len(signature) != SIGNATURE_BYTES or signature[0] not in RECOVERY_BYTES:
        return None
    try:
        key = verify_message(message, signature)
    except Exception as e:
        # The library raises a different error for each kind of impossible r and s
        print(f"[STEEM SIGNATURE] Unusable signature: {type(e).__name__}")
        return None
    return str(PublicKey(key.hex())) if key else None
