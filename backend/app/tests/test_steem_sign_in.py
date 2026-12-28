"""
Signing in with Steem: a Keychain signature or a posting key must belong to the
account. Run from backend/: python -m unittest app.tests.test_steem_sign_in

The signatures were made with steem-js, the library Keychain uses, and with
keys generated for this test only (PrivateKey.fromSeed). No network, no database.
"""
import unittest
from unittest.mock import patch

from app import steem_checker
from app.steem_checker import verify_posting_key, verify_signed_message
from app.steem_signature import signer_public_key

NAME = "alice.sig"
MESSAGE = "alice.sig|1700000000"
OWNER_SEED_KEY = "STM7BiAyywdd9MTC1eSXYTF6QPMxrdRPAvekPV6Ls7EBwP72Gp44y"
OTHER_SEED_KEY = "STM6SspmSFXnsqQ3tWDpUvmpHzrGcCsSjB3PizvjDC7HZv2zgewF3"
OWNER_SIGNATURE = (
    "2029e16b4e30262ed4560f79fe81463ad6c369b2b81e8c63a4456e184d7b6e78d7"
    "3e1898b87db8f59b1e5cbe23a2e200b2a94366b342b27d81ef7d5edba9fdedc3"
)
OTHER_SIGNATURE = (
    "202d2b9210df71be55678fe14f5eb8641217474de20299d693a0828b3830228fd4"
    "744365e2b4cacdb8592060c643380672e96ae5523895c5eb5aab5fceff890723"
)


def steem_answers(accounts):
    return patch.object(steem_checker, "_rpc", return_value=accounts)


def account(*keys):
    return [{"name": NAME, "posting": {"key_auths": [[key, 1] for key in keys]}}]


class SignerPublicKey(unittest.TestCase):
    def test_recovers_the_key_that_signed(self):
        self.assertEqual(signer_public_key(MESSAGE, OWNER_SIGNATURE), OWNER_SEED_KEY)
        self.assertEqual(signer_public_key(MESSAGE, OTHER_SIGNATURE), OTHER_SEED_KEY)

    def test_another_message_gives_another_key(self):
        self.assertNotEqual(signer_public_key(MESSAGE + "1", OWNER_SIGNATURE), OWNER_SEED_KEY)

    def test_what_is_not_a_signature_gives_none(self):
        broken = ["", "abc", "zz" * 65, "00" * 65, "1f" + "00" * 64, "1f" + "ff" * 64,
                  OWNER_SIGNATURE[:-2], OWNER_SIGNATURE + "00", "1b" + OWNER_SIGNATURE[2:]]
        for signature in broken:
            with self.subTest(signature=signature[:12]):
                self.assertIsNone(signer_public_key(MESSAGE, signature))


class SignedMessage(unittest.TestCase):
    def test_accepts_any_posting_key_of_the_account(self):
        with steem_answers(account(OTHER_SEED_KEY, OWNER_SEED_KEY)):
            self.assertTrue(verify_signed_message(NAME, MESSAGE, OWNER_SIGNATURE)["success"])

    def test_refuses_the_key_of_somebody_else(self):
        with steem_answers(account(OWNER_SEED_KEY)):
            self.assertFalse(verify_signed_message(NAME, MESSAGE, OTHER_SIGNATURE)["success"])

    def test_refuses_an_account_that_does_not_exist_or_has_no_keys(self):
        for answer in ([], None, account()):
            with self.subTest(answer=answer), steem_answers(answer):
                self.assertFalse(verify_signed_message(NAME, MESSAGE, OWNER_SIGNATURE)["success"])

    def test_nobody_gets_in_while_steem_is_unreachable(self):
        with steem_answers(steem_checker._RPC_UNAVAILABLE):
            result = verify_signed_message(NAME, MESSAGE, OWNER_SIGNATURE)
        self.assertFalse(result["success"])
        self.assertTrue(result["unavailable"])

    def test_a_broken_signature_does_not_reach_the_network(self):
        with steem_answers(account(OWNER_SEED_KEY)) as rpc:
            self.assertFalse(verify_signed_message(NAME, MESSAGE, "abc")["success"])
        rpc.assert_not_called()


class PostingKey(unittest.TestCase):
    def setUp(self):
        from beemgraphenebase.account import PrivateKey
        self.key = PrivateKey("11" * 32)
        self.wif = format(self.key, "WIF")

    def test_accepts_the_key_of_the_account(self):
        with steem_answers(account(str(self.key.pubkey))):
            self.assertTrue(verify_posting_key(NAME, self.wif)["success"])

    def test_refuses_the_key_of_somebody_else(self):
        with steem_answers(account(OWNER_SEED_KEY)):
            self.assertFalse(verify_posting_key(NAME, self.wif)["success"])

    def test_refuses_what_is_not_a_key(self):
        for key in ("", "abc", "5" * 51):
            with self.subTest(key=key[:5]), steem_answers(account(OWNER_SEED_KEY)):
                self.assertFalse(verify_posting_key(NAME, key)["success"])


if __name__ == "__main__":
    unittest.main()
