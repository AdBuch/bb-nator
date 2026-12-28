{{- define "bb-nator.validate" -}}
{{- if not (has .Values.mode (list "locked" "preview" "pilot")) -}}
{{- fail "mode must be locked, preview or pilot" -}}
{{- end -}}
{{- $tag := required "image.tag must be the matching immutable release image tag" .Values.image.tag -}}
{{- if has $tag (list "latest" "release-0.2") -}}{{- fail "moving image tags are forbidden" -}}{{- end -}}
{{- $_ := required "image.backend is required" .Values.image.backend -}}
{{- $_ := required "image.frontend is required" .Values.image.frontend -}}
{{- $_ := required "database.host is required" .Values.database.host -}}
{{- if not (regexMatch "^[a-zA-Z0-9][a-zA-Z0-9.-]*$" .Values.database.host) -}}{{- fail "database.host must be a DNS hostname (no URL or port)" -}}{{- end -}}
{{- $_ := required "database.name is required" .Values.database.name -}}
{{- if not (regexMatch "^[a-zA-Z0-9_]+$" .Values.database.name) -}}{{- fail "invalid database.name" -}}{{- end -}}
{{- if ne .Values.database.user "bbnator_app" -}}{{- fail "runtime DB user must be bbnator_app (RLS-bound)" -}}{{- end -}}
{{- $_ := required "database.existingSecret is required" .Values.database.existingSecret -}}
{{- $_ := required "database.caConfigMap is required" .Values.database.caConfigMap -}}
{{- if empty .Values.networkPolicy.dbCidrs -}}{{- fail "networkPolicy.dbCidrs must contain DB endpoint CIDRs" -}}{{- end -}}
{{- $_ := required "networkPolicy.dns.namespace is required" .Values.networkPolicy.dns.namespace -}}
{{- if empty .Values.networkPolicy.dns.podLabels -}}{{- fail "networkPolicy.dns.podLabels is required" -}}{{- end -}}
{{- if not (regexMatch "^[a-z0-9][a-z0-9-]{1,62}$" .Values.tenant.id) -}}{{- fail "invalid tenant.id" -}}{{- end -}}
{{- range concat .Values.networkPolicy.dbCidrs .Values.networkPolicy.ldapCidrs -}}
{{- if or (eq . "0.0.0.0/0") (eq . "::/0") -}}{{- fail "unrestricted egress CIDRs are forbidden" -}}{{- end -}}
{{- end -}}
{{- if eq .Values.mode "preview" -}}
{{- if not .Values.previewAcknowledged -}}{{- fail "preview requires explicit previewAcknowledged=true" -}}{{- end -}}
{{- if not (hasSuffix "_preview" .Values.database.name) -}}{{- fail "preview database.name must end in _preview" -}}{{- end -}}
{{- end -}}
{{- if ne .Values.mode "pilot" -}}
{{- if .Values.ingress.enabled -}}{{- fail "Ingress is only permitted in pilot mode" -}}{{- end -}}
{{- if or .Values.ldap.url .Values.networkPolicy.ldapCidrs -}}{{- fail "LDAP is disabled outside pilot mode" -}}{{- end -}}
{{- else -}}
{{- if .Values.previewAcknowledged -}}{{- fail "pilot must not acknowledge demo mode" -}}{{- end -}}
{{- if not (hasSuffix "_pilot" .Values.database.name) -}}{{- fail "pilot database.name must end in _pilot" -}}{{- end -}}
{{- if not .Values.ingress.enabled -}}{{- fail "pilot requires HTTPS Ingress; no HTTP login" -}}{{- end -}}
{{- if not .Values.ingress.tlsEnforcementReviewed -}}{{- fail "pilot requires operator review of HTTPS-only ingress and rate limits" -}}{{- end -}}
{{- if not (regexMatch "^ldaps://[a-zA-Z0-9][a-zA-Z0-9.-]*(:636)?/?$" .Values.ldap.url) -}}{{- fail "pilot requires an ldaps:// directory URL on port 636" -}}{{- end -}}
{{- $_ := required "ldap.base is required for pilot" .Values.ldap.base -}}
{{- $_ := required "ldap.subjectAttribute is required for pilot" .Values.ldap.subjectAttribute -}}
{{- if empty .Values.networkPolicy.ldapCidrs -}}{{- fail "networkPolicy.ldapCidrs is required for pilot" -}}{{- end -}}
{{- $_ := required "ingress.className is required for pilot" .Values.ingress.className -}}
{{- $_ := required "ingress.host is required for pilot" .Values.ingress.host -}}
{{- $_ := required "ingress.tlsSecret is required for pilot" .Values.ingress.tlsSecret -}}
{{- $_ := required "networkPolicy.ingressController.namespace is required for pilot" .Values.networkPolicy.ingressController.namespace -}}
{{- if empty .Values.networkPolicy.ingressController.podLabels -}}{{- fail "networkPolicy.ingressController.podLabels is required for pilot" -}}{{- end -}}
{{- end -}}
{{- end -}}
