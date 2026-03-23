import sys

file_path = "d:/jewellery-/backend/controllers/customerController.js"
with open(file_path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

target_create = "  const { name, phone, email, address, branchId, city, state, pincode, gstin, partyType, nationality, community, language, panNumber, birthday, weddingDate } = req.body;"
new_create = "  const { name, phone, email, address, branchId, city, state, pincode, gstin, partyType, nationality, community, language, panNumber, birthday, weddingDate, alternatePhone, whatsappNumber, customerType, preferredCategory, PanLink } = req.body;"

target_update = "  const { name, phone, email, address, branchId, city, state, pincode, gstin, partyType, nationality, community, language, panNumber, birthday, weddingDate } = req.body;"

for i in range(len(lines)):
    if target_create in lines[i]:
        lines[i] = lines[i].replace(target_create, new_create)

with open(file_path, 'w', encoding='utf-8') as f:
    f.writelines(lines)
