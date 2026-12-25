# Browsers, ffmpeg and Python for the whole benchmark. The versions are fixed by digest and archive date.
FROM mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe
RUN rm /etc/apt/sources.list.d/*.sources \
 && echo 'deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg check-valid-until=no] https://snapshot.ubuntu.com/ubuntu/20261220T000000Z noble main universe' > /etc/apt/sources.list \
 && apt-get update -qq \
 && apt-get install -qq -y --no-install-recommends ffmpeg python3 >/dev/null \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /tools
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --silent
