#!/usr/bin/env bash
set -euo pipefail
chart="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
base=(-f "$chart/ci/values-test.yaml")
preview=("${base[@]}" -f "$chart/values-preview.yaml")
pilot=("${base[@]}" -f "$chart/values-pilot.yaml" -f "$chart/ci/values-pilot-test.yaml")
for mode in locked preview pilot; do
  case "$mode" in
    locked) args=("${base[@]}");;
    preview) args=("${preview[@]}");;
    pilot) args=("${pilot[@]}");;
  esac
  helm lint "$chart" --strict "${args[@]}"
  helm template bb-nator "$chart" -n bb-nator-test "${args[@]}" > "$tmp/$mode.yaml"
  grep -q 'sslmode=verify-full' "$tmp/$mode.yaml"
  grep -q 'DB_USER: "bbnator_app"' "$tmp/$mode.yaml"
  grep -q 'kind: NetworkPolicy' "$tmp/$mode.yaml"
  grep -q 'kind: Deployment' "$tmp/$mode.yaml"
  grep -q 'release-0.2-20000101000000-0000000' "$tmp/$mode.yaml"
  if grep -q '^kind: Secret$' "$tmp/$mode.yaml"; then
    echo "chart must not create secrets"; exit 1
  fi
done
grep -q 'SPRING_PROFILES_ACTIVE: "prod"' "$tmp/locked.yaml"
grep -q 'BBNATOR_PILOT_ENABLED: "false"' "$tmp/locked.yaml"
grep -q 'SPRING_PROFILES_ACTIVE: "demo"' "$tmp/preview.yaml"
grep -q 'BBNATOR_DEMO_IN_CLUSTER: "true"' "$tmp/preview.yaml"
grep -q 'BBNATOR_PILOT_ENABLED: "false"' "$tmp/preview.yaml"
! grep -q '^kind: Ingress$' "$tmp/preview.yaml" || exit 1
! grep -q '^kind: Ingress$' "$tmp/locked.yaml" || exit 1
! grep -q 'name: BBNATOR_BOOTSTRAP_ADMIN' "$tmp/preview.yaml" || exit 1
grep -q 'SPRING_PROFILES_ACTIVE: "prod"' "$tmp/pilot.yaml"
grep -q 'BBNATOR_PILOT_ENABLED: "true"' "$tmp/pilot.yaml"
grep -q 'SESSION_COOKIE_SECURE: "true"' "$tmp/pilot.yaml"
grep -q '^kind: Ingress$' "$tmp/pilot.yaml"
grep -q 'secretName: "test-tls"' "$tmp/pilot.yaml"
grep -q 'name: BBNATOR_BOOTSTRAP_ADMIN' "$tmp/pilot.yaml"
reject() {
  if helm template bb-nator "$chart" "$@" > "$tmp/rejected.yaml" 2>"$tmp/error"; then
    echo "unexpected render success"; exit 1
  fi
}
reject "${preview[@]}" --set ingress.enabled=true
reject "${preview[@]}" --set previewAcknowledged=false
reject "${preview[@]}" --set database.name=wrong_database
reject "${preview[@]}" --set ldap.url=ldaps://directory.example.invalid
reject "${pilot[@]}" --set ingress.tlsEnforcementReviewed=false
reject "${pilot[@]}" --set ingress.enabled=false
reject "${pilot[@]}" --set database.name=bbnator_preview
reject "${base[@]}" --set-json 'networkPolicy.dbCidrs=[]'
reject "${pilot[@]}" --set ldap.url=ldap://directory.example.invalid
reject "${base[@]}" --set image.tag=release-0.2
reject "${base[@]}" --set database.user=postgres
reject "${base[@]}" --set 'networkPolicy.dbCidrs={0.0.0.0/0}'
reject -f "$chart/values-preview.yaml"
echo "Helm render gates passed"
