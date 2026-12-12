# Implement Indian PAN and NGO Darpan ID Format Validation Using Regex

I want to implement regex-based format validation for Indian PAN IDs and NGO Darpan IDs in the existing NGO–Volunteer Welfare Platform.

This is a hackathon demonstration. Do not integrate any government API, paid verification service, Firebase OTP, or external verification service.

## 1. PAN ID Format Validation

Implement the standard Indian PAN format using this regular expression:

regex
^[A-Z]{5}[0-9]{4}[A-Z]$
