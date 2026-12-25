# Reproduce the measurements of the eXeLearning package reader. Needs Docker, git, Python 3 and make.
SHELL := /bin/bash
.SHELLFLAGS := -o pipefail -c
IMAGE := elpx-reader-bench
VOLUME := elpx-reader-fixtures
RESULTS ?= results/2026-12-25
OUT ?= work/results
RUN = docker run --rm --init --label $(IMAGE) --network none -v $(VOLUME):/fixtures -v "$(CURDIR):/b:ro"
READER = /b/work/apps/viewer-before/vendor/exelearning/package-reader.min.js
PAIRS ?= 5
.PHONY: help setup fixtures fixtures-small differential remote-test benchmark-smoke benchmark network-smoke network retention report verify clean

help:
	@echo "setup            build the image and download the pinned revisions"
	@echo "fixtures         make all the courses (about 1 min, 2.6 GB) and check their SHA-256"
	@echo "benchmark-smoke  small courses, tests and one run of each kind (about 3 min)"
	@echo "benchmark        the whole memory benchmark (about 1 h) into OUT"
	@echo "network          the whole simulated network benchmark (about 3 h) into OUT"
	@echo "retention        memory left after 120 page changes and 40 courses (about 8 min)"
	@echo "report           rebuild the tables and figures of RESULTS from its raw data"
	@echo "verify           check the published checksums, and that report gives the published files"
	@echo "clean            remove the image, the volume and work/"

setup:
	docker build -q -t $(IMAGE) .
	python3 scripts/setup.py

fixtures fixtures-small:
	docker volume create --label $(IMAGE) $(VOLUME) >/dev/null
	$(RUN) $(IMAGE) python3 /b/scripts/make-fixtures.py /fixtures /b/work/apps/corpus/corpus/valid/all-idevices.elpx /b/fixtures/manifest.json $(if $(findstring small,$@),--small)

differential:
	$(RUN) $(IMAGE) bash -c 'cp -r /b/differential . && node differential/difftest.mjs --old $(READER) --new $(subst before,after,$(READER)) --corpus /b/work/apps/corpus' | tail -4

remote-test:
	$(RUN) $(IMAGE) node --test /b/remote/remote.test.mjs

benchmark-smoke: fixtures-small differential remote-test
	mkdir -p $(OUT)/raw && rm -f $(OUT)/raw/*
	scripts/benchmark.sh $(OUT)/raw/reproduced.jsonl smoke
	$(MAKE) network-smoke
	python3 scripts/report.py $(OUT)
	python3 -I -c 'import json,sys; bad=[l for f in sys.argv[1:] for l in open(f) if not json.loads(l)["ok"]]; print(*bad); sys.exit(bool(bad))' $(OUT)/raw/*.jsonl

benchmark:
	mkdir -p $(OUT)/raw && test ! -e $(OUT)/raw/reproduced.jsonl
	scripts/benchmark.sh $(OUT)/raw/reproduced.jsonl

network-smoke:
	mkdir -p $(OUT)/raw
	scripts/network.sh $(OUT)/raw/network.jsonl smoke
network:
	mkdir -p $(OUT)/raw && test ! -e $(OUT)/raw/network.jsonl
	scripts/network.sh $(OUT)/raw/network.jsonl

retention:
	mkdir -p $(OUT)/raw
	for v in viewer-before viewer-after; do $(RUN) --shm-size=2g --cpus 2 --memory 3g --memory-swap 3g $(IMAGE) node /b/scripts/retention.mjs /b/work/apps/$$v; done | tee -a $(OUT)/raw/retention.jsonl

report:
	python3 scripts/report.py $(RESULTS)

verify:
	cd $(RESULTS) && shasum -a 256 -c --quiet SHA256SUMS
	rm -rf work/verify && mkdir -p work/verify && cp -R $(RESULTS)/raw work/verify/raw
	python3 scripts/report.py work/verify
	for f in summary.json summary.csv network.csv tables.es.md tables.en.md figures; do diff -r $(RESULTS)/$$f work/verify/$$f || exit 1; done
	@echo "The published files match their raw data"

clean:
	-docker volume rm $(VOLUME)
	-docker image rm $(IMAGE)
	rm -rf work
