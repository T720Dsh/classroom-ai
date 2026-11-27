# Shared response validation before import selection

RelationshipPanel validateState is now reused by ordinary rule responses and import confirmation. Previously import checked only object existence, allowing malformed day/resource values to select a new session before rendering failed. Import now runs the same bounds/type/ending checks before any selected-state or storage update.

Node65/Python51 pass. Production import callback test uses actual production validator, valid complete response fixture and rejects malformed success day99 while preserving prior week. No browser file-picker/visual acceptance implied.
