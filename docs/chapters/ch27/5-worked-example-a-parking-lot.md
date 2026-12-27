---
title: "Worked example: a parking lot"
description: "Chapter 27, lesson 5 of System Design: From Zero to Advanced."
chapter: 27
lesson: 5
---

# Worked example: a parking lot

{{where}}

### The task: designing a parking lot: requirements { #s39 data-t=1848 }

Our demonstration: designing a parking lot, a classic interview question. After clarifying questions, we agree: spots come in three sizes, small for motorbikes, medium for cars, and large for buses and vans. A vehicle parks in the smallest free spot that fits it.

<div class="slide"><p class="intro">After clarifying questions:</p><ol><li>Spots in three sizes: small (motorbike), medium (car), large (bus/van)</li><li>A vehicle parks in the smallest free spot that fits</li><li>Ticket on entry; pay on exit; pricing rules will change often</li><li>Show free spots per size; handle ‘lot full’</li><li>Later: EV charging spots, reservations</li></ol></div>

Drivers get a ticket on entry, and pay on exit, and the business warns that pricing rules will change often. The system shows free spots per size, and handles a full lot. Later features, like electric vehicle charging spots and reservations, are out of scope for now, but the design should allow them. That last line is a hint: plan for extension.

### Step 1: Classes and responsibilities { #s40 data-t=1896 }

Step one: classes and responsibilities. The parking lot has many spots, handles entering and exiting, and finds a spot for each vehicle. A spot knows its size, and whether a vehicle fits. A vehicle has a plate and a size. A ticket records the vehicle, the spot, and the entry time.

<figure markdown="span">![Picture: Step 1: Classes and responsibilities. It shows: ParkingLot; enter(), exit(); finds spots; uses; has many; issues; Spot; PricingStrategy; id, size; fits(vehicle); price(minutes); isa; refers to; Vehicle; Ticket; HourlyPricing; plate, size; id, vehicle, spot, entered; is a PricingStrategy](../../assets/fig/27-40.webp){ width=1280 height=781 loading=lazy }</figure>

Pricing is separated into its own abstraction, pricing strategy, with one method: price for a number of minutes. Hourly pricing is one implementation. The lot uses a strategy, but doesn’t know which. Because the business said pricing changes often, we isolated exactly the part that changes: the [strategy pattern](../../glossary.md#strategy){.term}, and the open closed principle, applied.

### Step 2: The code (runnable) { #s41 data-t=1946 }

Step two: the code, from our runnable demo. A spot fits a vehicle if it’s empty, and at least as big. The lot’s enter method sorts spots from smallest to largest, takes the first that fits, and raises lot full if none does. It marks the spot taken, creates a ticket with a new ID, and returns it.

```{ .python }
class Spot:
    def fits(self, v): return self.vehicle is None and v.size.value <= self.size.value
class ParkingLot:
    def enter(self, v, now):
        spot = next((s for s in sorted(self.spots, key=lambda s: s.size.value) if s.fits(v)), None)
        if not spot: raise RuntimeError(f"lot full for {v.size.name}")
        spot.vehicle = v; t = Ticket(next(self._ids), v, spot, now); self.tickets[t.id] = t; return t
    def exit(self, ticket_id, now):
        t = self.tickets.pop(ticket_id); t.spot.vehicle = None
        return self.pricing.price(minutes_between(t.entered, now))
class HourlyPricing(PricingStrategy):
    def price(self, minutes): return math.ceil(minutes / 60) * self.per_hour
```

Exit removes the ticket, frees the spot, and asks the pricing strategy for the price, given the minutes parked. Hourly pricing rounds up to whole hours. Each class is small, and each method does one thing. Notice the lot never contains a pricing formula: that’s the pricing strategy’s single responsibility.

### Designing errors, not just successes { #s42 data-t=1993 }

Good designs also design their errors. Use specific exception types, like lot full, ticket not found, and illegal transition, instead of one generic error, so callers can respond appropriately. Fail early, with a clear message, rather than returning nothing and letting a confusing error appear somewhere else later.

<div class="slide"><ol><li>Specific exceptions: LotFull, TicketNotFound, IllegalTransition — not a generic error</li><li>Fail early with a clear message; never return None for ‘something went wrong’</li><li>Errors are part of the interface: document and test them</li><li>At service boundaries, map them to HTTP codes (409, 404 — Ch 3)</li></ol></div>

Errors are part of a class’s interface: document them, and test them, as our full lot test did. And at a service’s boundary, map them to the right HTTP status codes from [Chapter 5](../ch05/index.md): lot full might become 409, conflict, and ticket not found becomes 404.

### Step 3: Running it (real output) { #s43 data-t=2040 }

Step three: running it, with three spots: one small, one medium, one large, and hourly pricing at 250. The real output: the motorbike gets small spot A one; the car gets medium B one. A second car finds no medium spot free, so it takes the large spot C one. Then a bus arrives: lot full.

```{ .python }
lot = ParkingLot([Spot('A1', SMALL), Spot('B1', MEDIUM), Spot('C1', LARGE)], HourlyPricing(2.5))

# Output:
# motorbike -> spot A1, car -> spot B1
# second car -> spot C1
# bus: lot full for LARGE
# car leaves after 2h10m: $7.50 (hourly)
lot.pricing = FirstHourFree(HourlyPricing(2.5))       # decorator, swapped at runtime
# motorbike leaves after 1h30m: $2.50 (first hour free)
```

The car leaves after two hours ten minutes, which rounds up to three hours: 750. Then the business introduces a promotion: first hour free. We wrap the hourly pricing in a first hour free decorator, and swap it in while the program runs, without changing the parking lot at all.

The motorbike, after an hour and a half, pays for just the remaining half hour, rounded up: 250. New business rules, zero changes to tested code.

### Step 3b: Display boards with the observer pattern { #s44 data-t=2098 }

Step three b: the requirement to show free spots per size. Rather than making the parking lot call each display, the lot publishes a spot changed event whenever a spot is taken or freed. The entrance display board, the mobile app, and an occupancy statistics module all subscribe, with the observer pattern.

<figure markdown="span">![Picture: Step 3b: Display boards with the observer pattern. It shows: Entrance board; Small 0 - Medium 3 - Large 1’; ParkingLot; Mobile app; publishes SpotChanged; Occupancy stats; for pricing analysis](../../assets/fig/27-44.webp){ width=1060 height=785 loading=lazy }</figure>

Adding a new subscriber, say, a sign on the highway, never changes the parking lot class. Inside one program it’s the observer pattern; across services, it would be the event-driven architecture of [Chapter 15](../ch15/index.md).

### Step 4: Deep dive: the bus that couldn’t park { #s45 data-t=2139 }

Step four, a deep dive into what the demo revealed. The second car took the only large spot, so the bus that arrived next couldn’t park, although a car could have waited for a medium spot. Our smallest fit rule is greedy: it chooses the best spot now, ignoring the future.

<div class="slide sides"><div><b>What happened</b><ul><li>Second car took the only LARGE spot</li><li>Then a bus arrived → ‘lot full’</li><li>Smallest-fit is greedy: it ignores the future</li></ul></div><div><b>Design options</b><small>A SpotAssignmentStrategy!</small><ul><li>Reserve some large spots for large vehicles only</li><li>Let cars use large spots only when &gt; 80% full</li><li>Make the rule a strategy, so the business can choose</li></ul></div></div>

Options: reserve some large spots for large vehicles only; or let cars use large spots only when the lot is more than 80% full. Which is right is a business decision. So the design answer is to make spot assignment another strategy, like pricing, so the business can choose and change the rule.

Running code to find surprises like this is exactly why we build, not just draw.

### Step 5: Two cars, one last spot (chapter 14 again) { #s46 data-t=2190 }

Step five: concurrency. A real lot has several entry gates. Two cars arrive at the last free medium spot at the same moment. Both calls see B one free, and both assign it: two cars, one spot, the race condition from [Chapter 14](../ch14/index.md), inside an object. The fix: make finding and claiming a spot atomic.

<figure markdown="span">![Picture: Step 5: Two cars, one last spot (chapter 14 again). It shows: enter(car X); enter(car Y) (same millisecond); both see B1 free › both assign it x; fix: lock per lot (simple) or atomic claim per spot; ticket: B1; lot full](../../assets/fig/27-46.webp){ width=1280 height=444 loading=lazy }</figure>

For one process, a lock around the lot’s enter method is simple and fine. If the lot’s state lives in a database, shared by several servers, use the atomic conditional update: claim spot B one only if it’s still free. Car X gets B one; car Y is told the lot is full. Object design and system design meet here.

### Step 5b: Edge cases worth naming { #s47 data-t=2241 }

Step five b: edge cases worth naming in an interview, and in real life. A lost ticket: look the vehicle up by its plate from a camera, or charge the daily maximum. A car leaving without paying: the barrier only opens after payment.

<div class="slide"><table><thead><tr><th scope="col">Edge case</th><th scope="col">Design decision</th></tr></thead><tbody><tr><td>Lost ticket</td><td>Look up by plate (camera) or charge the daily maximum</td></tr><tr><td>Car leaves without paying</td><td>Barrier only opens after payment; record plate</td></tr><tr><td>Clock change at night (DST)</td><td>Store times in UTC; compute minutes from UTC (Ch 26)</td></tr><tr><td>Spot sensor broken</td><td>Mark spot out of service; exclude from search</td></tr><tr><td>Price rule changed while parked</td><td>Use the rule active at entry (store rule version on ticket)</td></tr></tbody></table></div>

A clock change at night: store times in UTC, so a car parked across a daylight saving change isn’t charged an extra hour, or one less. A broken spot sensor: mark the spot out of service, and exclude it from searches.

And if the price rule changes while a car is parked, use the rule active at entry, by storing the rule’s version on the ticket, so customers are charged what they expected. Each edge case becomes a small, testable decision.

### Objects and concurrency { #s48 data-t=2295 }

A final word on objects and concurrency. Immutable objects, like our value objects, are always safe to share between threads, because nobody can change them. Mutable shared objects, like the parking lot, need one owner, or a lock protecting the rule that must stay true, here: one car per spot.

<div class="slide"><ol><li>Immutable objects (value objects) are always safe to share between threads</li><li>Mutable shared objects need one owner, or a lock around the invariant</li><li>Keep locked sections tiny; never call slow I/O while holding a lock (Ch 14)</li><li>In services, prefer state in the database with atomic updates over in-memory locks</li></ol></div>

Keep locked sections tiny, and never call slow input or output, like a payment provider, while holding a lock, as [Chapter 14](../ch14/index.md) taught. And in services with several servers, keep shared state in the database, with atomic updates, rather than in-memory locks that only protect one process.

### Step 6: Adding features later { #s49 data-t=2341 }

Step six: does the design survive new features? A weekend flat price is a new pricing strategy class, open closed in action. Electric vehicle charging spots: a spot has a charger, by composition, rather than a tree of subclasses like electric small spot and electric medium spot.

<div class="slide"><table><thead><tr><th scope="col">New requirement</th><th scope="col">Change</th><th scope="col">Principle at work</th></tr></thead><tbody><tr><td>Weekend flat price</td><td>New PricingStrategy class</td><td>Open/closed</td></tr><tr><td>EV charging spots</td><td>Spot HAS a Charger (composition), not EVSpot subclass tree</td><td>Composition</td></tr><tr><td>Reservations</td><td>New ReservationService; Spot gets ‘reserved_until’</td><td>Single responsibility</td></tr><tr><td>Pay by app</td><td>PaymentGateway interface + adapters</td><td>Dependency inversion, adapter</td></tr></tbody></table></div>

Reservations become a new reservation service, with a reserved until field on spots: a new responsibility, a new class. And paying by app uses a payment gateway interface, with adapters for each provider. Each feature adds pieces, instead of growing one function. That’s the opposite of our opening story.

### Step 7: Tests that the design makes easy { #s50 data-t=2389 }

Step seven: tests. Because responsibilities are separated, tests are small and direct. A motorbike in a lot with one small and one large spot takes the small one. First hour free costs nothing for exactly 60 minutes, and 250 for 61: testing the edge of the rule, the place bugs usually hide.

```{ .python }
def test_motorbike_takes_smallest_spot():
    lot = ParkingLot([Spot('S', SMALL), Spot('L', LARGE)], HourlyPricing(1))
    assert lot.enter(Vehicle('M', SMALL), T0).spot.id == 'S'

def test_first_hour_free():
    assert FirstHourFree(HourlyPricing(2.5)).price(60) == 0
    assert FirstHourFree(HourlyPricing(2.5)).price(61) == 2.5

def test_full_lot_raises():
    lot = ParkingLot([Spot('S', SMALL)], HourlyPricing(1))
    with pytest.raises(RuntimeError): lot.enter(Vehicle('C', MEDIUM), T0)
```

And a car arriving at a lot with only a small spot gets an error. Pricing is tested without building a lot at all. When a design is hard to test, that’s usually a design problem, not a testing problem: the class is doing too much, or creating its own dependencies.

### Object-oriented design interviews: tips { #s51 data-t=2434 }

Some tips for object-oriented design interviews, which we’ll expand in [Chapter 29](../ch29/index.md). Spend the first five minutes on questions and use cases, not code. Name classes from the nouns in the requirements, and justify each one’s responsibility. Point to where change is expected, like pricing, and isolate it with a strategy or state.

<div class="slide"><ol><li>Spend the first 5 minutes on questions and use cases, not code</li><li>Name classes from the nouns; justify each responsibility</li><li>Point to where change is expected and isolate it (strategy, state)</li><li>Write the 2-3 most important methods, not every getter</li><li>Bring up concurrency and edge cases yourself</li></ol></div>

Write the two or three most important methods in real code, not every getter and setter. And bring up concurrency and edge cases yourself, like two cars racing for the last spot: interviewers notice candidates who think about what can go wrong.
