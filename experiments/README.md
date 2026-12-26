# Experiments you can run yourself

Several chapters show results from small programs. This folder holds six of them, so you can check the results on your own computer.

| Program | Chapter | What it shows |
|---|---|---|
| `ch06_index.py` | 6 | How much an index speeds up a search |
| `ch08_load_balancing.py` | 8 | Round robin against least connections |
| `ch10_quorum.py` | 10 | When a read can miss the latest write |
| `ch11_hashing.py` | 11 | How many keys move when you add a server |
| `ch19_password_hash.py` | 19 | Why passwords need a slow hash |
| `ch30_load_test.py` | 28 and 30 | How the chat service behaves with 1, 10 and 50 clients |

## How to run them

1. Install Python 3.11 or newer.
2. For chapter 30 only, install its tools: `pip install fastapi uvicorn httpx pytest`
3. Run any program, for example: `python ch08_load_balancing.py`

Our results are in `results-2026-12-24.txt`. Times on your computer will differ, but the pattern should be the same.

## Where these programs come from

The index, load balancing and load test programs are the ones written for the video lessons, tidied up. The other programs, and the one-file version of the chat service, were written again for this folder from the descriptions in the lessons. The simulations in chapters 8 and 10 use pretend servers, not real ones.
