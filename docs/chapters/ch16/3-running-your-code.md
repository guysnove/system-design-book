---
title: "Running your code"
description: "Chapter 16, lesson 3 of System Design: From Zero to Advanced."
chapter: 16
lesson: 3
---

# Running your code

{{where}}

### Four ways to run your code { #s19 data-t=1014 }

Now, compute: where your code runs. There are four main options. Virtual machines give you a whole computer with an operating system. You manage everything from the operating system up, and scaling means starting more machines, which takes minutes. They give full control, and suit older software.

<div class="slide wide"><table><thead><tr><th scope="col">Option</th><th scope="col">You manage</th><th scope="col">Scales by</th><th scope="col">Best for</th></tr></thead><tbody><tr><td>Virtual machines</td><td>OS, runtime, app</td><td>Adding VMs (minutes)</td><td>Full control, legacy software</td></tr><tr><td>Containers on a managed service</td><td>Container image</td><td>Adding containers (seconds)</td><td>Most web services</td></tr><tr><td>Kubernetes</td><td>Cluster config + images</td><td>Pods and nodes</td><td>Many services, platform teams</td></tr><tr><td>Serverless functions</td><td>Just the function code</td><td>Per request, from zero</td><td>Spiky, event-driven tasks</td></tr></tbody></table></div>

Containers on a managed service, like Amazon ECS with Fargate, Google Cloud Run, or Azure Container Apps: you package your app as a container image, and the platform runs it. Containers start in seconds. This is a great default for most web services. Kubernetes is a powerful system for running many containers across many machines.

It offers great flexibility, but is complex to operate, so it suits companies with many services, and a platform team to run it. Serverless functions, like AWS Lambda: you upload just a function. It runs only when triggered, scales from zero to thousands automatically, and you pay per request. It is ideal for spiky, event-driven tasks. Let’s look at each a little closer.

### Virtual machines { #s20 data-t=1093 }

How do virtual machines work? A physical server, perhaps with 64 cores and 512 gigabytes of memory, runs a special program called a hypervisor, which divides the hardware into isolated slices. Each slice is a virtual machine, which behaves exactly like a separate computer, with its own operating system.

<figure markdown="span">![One physical server with 64 cores and 512 GB. A hypervisor divides it safely into virtual machines: one for customer A, one for customer B and one for you.](../../assets/fig/16-20.webp){ width=1241 height=676 loading=lazy }</figure>

Customer A, customer B, and you may share the same physical server, without being able to see each other. You choose a machine type: how many virtual CPUs and how much memory. Providers offer hundreds of types, optimized for computing, memory, storage, or graphics processors for machine learning.

### Containers vs virtual machines { #s21 data-t=1143 }

Containers are lighter. A virtual machine is a whole computer, including its own operating system: gigabytes in size, and it boots in tens of seconds or minutes. A container packages just your application and its libraries, sharing the operating system kernel of the machine it runs on. It is often only megabytes, and starts in about a second.

<div class="slide sides"><div><b>Virtual machine</b><small>A whole computer, including its own OS</small><ul><li>Gigabytes in size</li><li>Boots in tens of seconds to minutes</li><li>Strong isolation</li></ul></div><div><b>Container</b><small>Just your app + its libraries, sharing the host’s OS kernel</small><ul><li>Megabytes in size</li><li>Starts in about a second</li><li>Same image runs on a laptop and in production</li><li>Lighter isolation (often run inside VMs)</li></ul></div></div>

And the same container image runs identically on a developer’s laptop and in production, which removes the classic excuse, “But it works on my machine.” Docker made containers popular. Isolation is lighter than with virtual machines, so in the cloud, containers usually run inside virtual machines.

### A container image, defined in a Dockerfile { #s22 data-t=1194 }

How is a container image made? With a short recipe called a Dockerfile. Start from a small official Python image. Set a working folder, copy the list of libraries, and install them. Copy the application code. Run as a normal user, not root, for safety. Declare the port, and the command that starts the web server.

```{ .docker }
FROM python:3.12-slim                 # start from a small official image
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
USER 1000                             # don't run as root
EXPOSE 8080
CMD ["gunicorn", "-b", "0.0.0.0:8080", "chat.app:app"]

# $ docker build -t chat-api:1.42 .    → an image of ~120 MB
# $ docker run -p 8080:8080 chat-api:1.42
```

`docker build` turns this recipe into an image, here about 120 megabytes, tagged with a version: `chat-api:1.42`. That exact image is tested, and then the same image runs in staging and production. If version 1.43 has a bug, you simply run 1.42 again.

### Kubernetes in one picture { #s23 data-t=1243 }

Kubernetes runs containers across a cluster of machines, called nodes. You tell its control plane the desired state, for example: “I want six copies of the chat API.” Kubernetes schedules them as pods onto nodes with free capacity. The control plane’s state is stored in etcd, which, as we learned in [Chapter 14](../ch14/index.md), uses Raft.

<figure markdown="span">![Kubernetes. The control plane knows the wish: six copies of chat-api. It places them as pods on three nodes, two on each, next to other pods such as auth and search. If a node dies, its pods are created again on other nodes.](../../assets/fig/16-23.webp){ width=1271 height=773 loading=lazy }</figure>

Then Kubernetes constantly compares reality with the desired state. If a node dies, its pods are recreated on other nodes automatically. If you ask for ten copies, four more appear. This idea, describing what you want and letting a controller make it happen, is called declarative management.

Managed Kubernetes, such as Amazon EKS, Google GKE, and Azure AKS, runs the control plane for you.

### Desired state in Kubernetes { #s24 data-t=1301 }

In Kubernetes, desired state is written in a YAML file. This one declares a deployment called `chat-api`, and says: “I want six replicas”, which means six copies. Each copy runs the image `chat-api:1.42`, requests two CPUs and 4 gigabytes of memory, which helps the scheduler find space, and has a readiness probe: Kubernetes sends traffic only to copies whose `/ready` endpoint answers, the deep [health check](../../glossary.md#health-check){.term} from [Chapter 13](../ch13/index.md).

```{ .yaml }
apiVersion: apps/v1
kind: Deployment
metadata: { name: chat-api }
spec:
  replicas: 6                          # 'I want six copies'
  template:
    spec:
      containers:
      - name: chat-api
        image: registry.example.com/chat-api:1.42
        resources: { requests: { cpu: "2", memory: "4Gi" } }
        readinessProbe: { httpGet: { path: /ready, port: 8080 } }
```

To deploy a new version, change one line, the image tag, and Kubernetes replaces the copies gradually.

### Serverless functions: pay per request { #s25 data-t=1346 }

Serverless functions charge per request and per unit of compute time. Imagine an image resize function that runs for 300 milliseconds, with one gigabyte of memory, 2 million times a month. That is 600,000 gigabyte-seconds. At a typical price of about 1.7 thousandths of a cent per gigabyte-second, plus a small per-request charge, it costs roughly ten dollars a month.

<div class="slide sums"><p class="soft">Image-resize function: 300 ms, 1 GB memory, 2 million runs/month</p><p>Compute: 2,000,000 × 0.3 s × 1 GB = 600,000 GB-seconds</p><p>× ~$0.0000167 per GB-s ≈ $10 · + requests ≈ $0.40 → ≈ $10/month</p><p class="key">Zero traffic → $0 · 1,000 at once → 1,000 copies</p><p class="soft">Limits: cold starts (100 ms to seconds), max run time (e.g. 15 min), stateless</p></div>

These are illustrative numbers; always check current prices. With no traffic, it costs nothing. With a thousand uploads at once, a thousand copies run in parallel. You never think about servers. The limits: when a function hasn’t run recently, the first request suffers a cold start, from about a hundred milliseconds to a few seconds.

There is a maximum run time, 15 minutes on AWS Lambda. And functions are stateless, so state must live in databases or storage. At very high, steady traffic, serverless can also cost more than containers.

### When does serverless stop being cheaper? { #s26 data-t=1420 }

Serverless is cheap for spiky work, but let’s check a steady, busy workload: an API serving 1,000 requests per second, all day, each taking 50 milliseconds with half a gigabyte of memory. That is about 2.6 billion requests a month.

<div class="slide sums"><p class="soft">Steady API: 1,000 req/s, 50 ms, 512 MB each</p><p>Serverless: 2.6 billion req/month × 0.05 s × 0.5 GB ≈ 65M GB-s ≈ $1,100 + requests ≈ $520</p><p>≈ $1,600/month</p><p>Containers: 2 × 4-vCPU servers ≈ $250/month</p><p class="key">Spiky / low traffic → serverless wins · steady / high → containers win</p></div>

The compute comes to about 65 million gigabyte-seconds, roughly 1,100 dollars, plus about 520 for the requests themselves: about 1,600 dollars a month, with illustrative prices. Two four-core container servers could handle the same load for about 250 dollars. So the rule of thumb: for spiky or low traffic, serverless wins. For steady, high traffic, containers or virtual machines win. Many systems use both, each where it fits.

### Autoscaling: matching capacity to demand { #s27 data-t=1477 }

Autoscaling is how startup B survived. A metric, such as average CPU usage or requests per server, is watched constantly. A scaling policy sets a target, for example: keep average CPU around 60%. This style is called target tracking. When CPU rises to 85%, the policy adds servers to the group, which register with the load balancer automatically.

<figure markdown="span">![Autoscaling. The average CPU is 85%, above the target of 60%. So the scaling policy adds 3 servers to the group, which may have between 4 and 200. The new servers are added to the load balancer automatically.](../../assets/fig/16-27.webp){ width=1280 height=586 loading=lazy }</figure>

When traffic falls, servers are removed. Always set a minimum, so you never scale to too few, and a maximum, so a bug or an attack cannot create a huge bill. Two practical tips: new servers take time to start, so scale out early and scale in slowly. And for predictable peaks, like a daily evening rush, schedule extra capacity in advance.

### Autoscaling takes time { #s28 data-t=1536 }

Autoscaling is not instant, and that matters. Metrics are typically collected every minute, and the alarm often waits for two readings: about two minutes before anything happens. Then a new virtual machine must boot, start the application, and pass health checks: about three more minutes. Containers start faster, perhaps 30 seconds.

<div class="slide sums"><p class="soft">Metric collected every 60 s; alarm needs 2 data points → ~2 min</p><p>New VM boots + app starts + health checks pass → ~3 min (containers: ~30 s)</p><p>Total reaction ≈ 5 min for VMs, ≈ 2.5 min for containers</p><p class="key">A sudden ×3 spike must be absorbed by headroom for those minutes</p><p class="key">So: target 60% not 90%, keep warm minimums, pre-scale for known events</p></div>

So the total reaction is roughly five minutes for virtual machines, or two and a half for containers. During those minutes, a sudden spike must be absorbed by headroom: the spare capacity you already have. That is why the target is 60% CPU, not 90%. And for known events, like a product launch or a television advert, scale up in advance.

### Quick check

{{ask 16/3}}
