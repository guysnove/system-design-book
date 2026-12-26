# Chapter 19: a slow password hash against a plain fast one, on one processor core.
import hashlib, os, time
salt = os.urandom(16)
def per_second(f, seconds=1.0):
    n, t = 0, time.perf_counter()
    while time.perf_counter() - t < seconds: f(); n += 1
    return n / (time.perf_counter() - t)
slow = per_second(lambda: hashlib.scrypt(b"correct horse", salt=salt, n=2**14, r=8, p=1))
print(f"scrypt (n=16384, r=8, p=1): {1000 / slow:.0f} ms each, about {slow:.0f} guesses per second")
print(f"SHA-256:                    about {per_second(lambda: hashlib.sha256(salt + b'correct horse').digest()) / 1e6:.1f} million guesses per second")
