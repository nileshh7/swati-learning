#!/bin/sh
# Update the live app from GitHub: sudo sh /srv/learn/deploy/update.sh
set -e
cd /srv/learn
git pull --ff-only
.venv/bin/pip install -q -r requirements.txt
chown -R learn:learn /srv/learn
systemctl restart learn
sleep 3
systemctl is-active learn
git log --oneline -1
