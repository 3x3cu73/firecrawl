#!/bin/bash

# Check if file argument is provided
if [ "$#" -ne 1 ]; then
    echo "Usage: $0 <file_containing_urls>"
    echo "Example: $0 urls.txt"
    exit 1
fi

INPUT_FILE="$1"

# Check if the input file exists
if [ ! -f "$INPUT_FILE" ]; then
    echo "Error: File '$INPUT_FILE' not found."
    exit 1
fi

echo "Extracting all unique domains and subdomains from '$INPUT_FILE'..."

# How it works:
# 1. grep -oE extracts all URLs starting with http:// or https://
# 2. sed removes http://, https://
# 3. sed removes any trailing paths, queries, or fragments (everything from the first '/' onwards)
# 4. sort -u removes duplicates and sorts them alphabetically

grep -oE 'https?://[^"[:space:]]+' "$INPUT_FILE" | \
sed -E 's|^https?://||' | \
sed -E 's|/.*||' | \
sort -u
