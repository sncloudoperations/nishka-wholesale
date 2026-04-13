const bcrypt = require('bcryptjs');
const prisma = require('../utils/prismaClient');
const employeeService = require('../services/employeeService');

// Get current user profile
exports.getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        branch: true,
        terminals: {
          select: { id: true, name: true, terminalCode: true }
        },
        employeeProfile: {
          include: {
            designation: true,
            department: true
          }
        },
        biometricLogs: {
          take: 10,
          orderBy: { timestamp: 'desc' },
          include: {
            machine: {
              select: { name: true }
            }
          }
        }
      }
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Exclude sensitive data
    const { password, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all users
exports.getUsers = async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';

    // Define selection based on role
    const select = isAdmin ? {
      id: true,
      username: true,
      name: true,
      role: true,
      branchId: true,
      allowedModules: true,
      weekOffDay: true,
      incentivePercentage: true,
      profileImage: true,
      isActive: true,
      createdAt: true,
      terminals: {
        select: { id: true, name: true, terminalCode: true }
      },
      employeeProfile: {
        include: {
          designation: true,
          department: true
        }
      }
    } : {
      // Safe fields for non-admins (dropdowns, task assignments, etc.)
      id: true,
      username: true,
      name: true,
      role: true,
      branchId: true,
      allowedModules: true,
      profileImage: true,
      themeColor: true,
      isActive: true, // Added for UI status indicators
      employeeProfile: {
        select: {
          designation: { select: { name: true } },
          department: { select: { name: true } },
          email: true,
          phone: true
        }
      }
    };

    const { branchId } = req.query;
    const where = isAdmin 
      ? (branchId ? { branchId: parseInt(branchId) } : {}) 
      : { branchId: req.user.branchId };

    const users = await prisma.user.findMany({
      where,
      select,
      orderBy: { createdAt: 'desc' }
    });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Create new user
exports.createUser = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can create users' });
  }
  const {
    username, password, name, role, allowedModules, branchId, incentivePercentage,
    designation, department, joiningDate, basicSalary, labourRule, nationalId,
    employeeCode, bankName, accountNumber, ifscCode, branchName, terminalIds, dob, weddingDate,
    themeColor, weekOffDay, biometricId, familyDetails, documents, address, email,
    experienceYears, grade, approvalManagerId
  } = req.body;
  try {
    const existingUser = await prisma.user.findUnique({ where: { username } });
    if (existingUser) {
      return res.status(400).json({ message: 'Username already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Handle Employee Code
    let finalEmployeeCode = employeeCode;
    if (!finalEmployeeCode) {
      const lastEmployee = await prisma.employeeProfile.findFirst({
        where: { employeeCode: { startsWith: 'EMP' } },
        orderBy: { employeeCode: 'desc' }
      });

      if (lastEmployee && lastEmployee.employeeCode) {
        const lastNum = parseInt(lastEmployee.employeeCode.replace('EMP', ''));
        finalEmployeeCode = `EMP${(lastNum + 1).toString().padStart(3, '0')}`;
      } else {
        finalEmployeeCode = 'EMP001';
      }
    }

    // Handle designation - either use existing ID or create new
    let designationId = null;
    if (designation) {
      if (typeof designation === 'number' || !isNaN(designation)) {
        designationId = parseInt(designation);
      } else {
        // Create new designation
        const newDesignation = await prisma.designation.upsert({
          where: { name: designation },
          update: {},
          create: { name: designation }
        });
        designationId = newDesignation.id;
      }
    }

    // Handle department - either use existing ID or create new
    let departmentId = null;
    if (department) {
      if (typeof department === 'number' || !isNaN(department)) {
        departmentId = parseInt(department);
      } else {
        // Create new department
        const newDepartment = await prisma.department.upsert({
          where: { name: department },
          update: {},
          create: { name: department }
        });
        departmentId = newDepartment.id;
      }
    }

    // Manual grade
    const exp = experienceYears ? parseFloat(experienceYears) : 0;
    const finalGrade = grade ? parseInt(grade) : 8;

    const user = await prisma.user.create({
      data: {
        username,
        name,
        password: hashedPassword,
        role: role || 'staff',
        allowedModules: allowedModules || [],
        branchId: branchId ? parseInt(branchId) : null,
        weekOffDay: weekOffDay !== undefined ? parseInt(weekOffDay) : 0,
        incentivePercentage: incentivePercentage ? parseFloat(incentivePercentage) : 0,
        terminals: terminalIds && Array.isArray(terminalIds) ? { connect: terminalIds.map(id => ({ id: parseInt(id) })) } : undefined,
        employeeProfile: {
          create: {
            designationId,
            departmentId,
            employeeCode: finalEmployeeCode,
            joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
            basicSalary: basicSalary ? parseFloat(basicSalary) : 0,
            labourRule,
            nationalId,
            accountNumber,
            ifscCode,
            branchName,
            biometricId: biometricId || null,
            dob: dob ? new Date(dob) : null,
            weddingDate: weddingDate ? new Date(weddingDate) : null,
            familyDetails: familyDetails || [],
            documents: documents || [],
            address: address || null,
            email: email || null,
            experienceYears: exp,
            grade: finalGrade
          }
        }
      }
    });

    res.status(201).json({ message: 'User created successfully', user });
  } catch (err) {
    console.error("Create User Error:", err);
    res.status(500).json({ error: err.message });
  }
};

// Toggle User Active/Inactive status
exports.toggleUserStatus = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can change user status' });
  }
  const { id } = req.params;
  try {
    const user = await prisma.user.findUnique({ where: { id: parseInt(id) }, select: { isActive: true } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const updated = await prisma.user.update({
      where: { id: parseInt(id) },
      data: { isActive: !user.isActive }
    });
    res.json({
      message: updated.isActive ? 'User activated successfully' : 'User deactivated successfully',
      isActive: updated.isActive
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update user password
exports.updatePassword = async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  try {
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: parseInt(id) },
      data: { password: hashedPassword }
    });
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update user details (Role/Modules)
exports.updateUser = async (req, res) => {
  const { id } = req.params;

  // 1. Authorization: Allow Admin OR the user themselves
  if (req.user.role !== 'admin' && req.user.id !== parseInt(id)) {
    return res.status(403).json({ error: 'You are not authorized to update this user' });
  }

  // 2. Detect Partial Profile/Theme Update
  // If the request only contains 'themeColor' or 'profileImage' and NO critical admin fields (role, branchId, etc.)
  // We treat it as a safe partial update. This prevents Admins from accidentally wiping their own data (terminals, branches) 
  // when saving a theme (which sends a partial object).
  const { themeColor, profileImage } = req.body;
  const isPartialUpdate = (themeColor !== undefined || profileImage !== undefined) &&
    req.body.role === undefined &&
    req.body.branchId === undefined &&
    req.body.username === undefined;

  if (isPartialUpdate || req.user.role !== 'admin') {
    try {
      const updateData = {};
      if (themeColor !== undefined) updateData.themeColor = themeColor;
      if (profileImage !== undefined) updateData.profileImage = profileImage;

      // If there's nothing to update, just return
      if (Object.keys(updateData).length === 0) {
        return res.json({ message: 'No changes detected' });
      }

      const user = await prisma.user.update({
        where: { id: parseInt(id) },
        data: updateData
      });
      return res.json({ message: 'Profile updated successfully', user });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // 3. Admin Full Update Logic
  // This expects a FULL user object. Missing fields might be set to null/default depending on logic.
  const {
    name, role, allowedModules, branchId, incentivePercentage,
    designation, department, joiningDate, basicSalary, labourRule, nationalId,
    employeeCode, bankName, accountNumber, ifscCode, branchName, terminalIds, dob, weddingDate,
    weekOffDay, biometricId, familyDetails, documents, address, email,
    experienceYears, grade, approvalManagerId
    // themeColor is already extracted above
  } = req.body;

  try {
    // Handle designation
    let designationId = null;
    if (designation) {
      if (typeof designation === 'number' || !isNaN(designation)) {
        designationId = parseInt(designation);
      } else {
        const newDesignation = await prisma.designation.upsert({
          where: { name: designation },
          update: {},
          create: { name: designation }
        });
        designationId = newDesignation.id;
      }
    }

    // Handle department
    let departmentId = null;
    if (department) {
      if (typeof department === 'number' || !isNaN(department)) {
        departmentId = parseInt(department);
      } else {
        const newDepartment = await prisma.department.upsert({
          where: { name: department },
          update: {},
          create: { name: department }
        });
        departmentId = newDepartment.id;
      }
    }

    // Manual grade
    const exp = experienceYears !== undefined ? parseFloat(experienceYears) : undefined;
    const finalGrade = grade !== undefined ? parseInt(grade) : undefined;

    const updateData = {
      name: name,
      role: role,
      allowedModules: allowedModules,
      branchId: branchId ? parseInt(branchId) : null,
      weekOffDay: weekOffDay !== undefined ? parseInt(weekOffDay) : undefined,
      incentivePercentage: incentivePercentage ? parseFloat(incentivePercentage) : 0,
      employeeProfile: {
        upsert: {
          create: {
            designationId,
            departmentId,
            employeeCode,
            joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
            basicSalary: basicSalary ? parseFloat(basicSalary) : 0,
            labourRule,
            nationalId,
            bankName,
            accountNumber,
            ifscCode,
            branchName,
            biometricId: biometricId || null,
            dob: dob ? new Date(dob) : null,
            weddingDate: weddingDate ? new Date(weddingDate) : null,
            familyDetails: familyDetails !== undefined ? familyDetails : undefined,
            documents: documents !== undefined ? documents : undefined,
            address: address !== undefined ? address : undefined,
            email: email !== undefined ? email : undefined,
            experienceYears: exp,
            grade: finalGrade,
            approvalManagerId: approvalManagerId ? parseInt(approvalManagerId) : null
          },
          update: {
            designationId,
            departmentId,
            employeeCode,
            joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
            basicSalary: basicSalary ? parseFloat(basicSalary) : 0,
            labourRule,
            nationalId,
            bankName,
            accountNumber,
            ifscCode,
            branchName,
            biometricId: biometricId || null,
            dob: dob ? new Date(dob) : null,
            weddingDate: weddingDate ? new Date(weddingDate) : null,
            familyDetails: familyDetails !== undefined ? familyDetails : undefined,
            documents: documents !== undefined ? documents : undefined,
            address: address !== undefined ? address : undefined,
            email: email !== undefined ? email : undefined,
            experienceYears: exp,
            grade: finalGrade
          }
        }
      }
    };

    // Safely handle relations
    if (terminalIds !== undefined) {
      updateData.terminals = {
        set: Array.isArray(terminalIds) ? terminalIds.map(id => ({ id: parseInt(id) })) : []
      };
    }

    // Add themeColor if present in full update
    if (themeColor !== undefined) {
      updateData.themeColor = themeColor;
    }

    const user = await prisma.user.update({
      where: { id: parseInt(id) },
      data: updateData
    });

    res.json({ message: 'User updated successfully', user });
  } catch (err) {
    console.error("Update User Error:", err);
    res.status(500).json({ error: err.message });
  }
};

// Upload Profile Image
exports.uploadProfileImage = async (req, res) => {
  const { id } = req.params;

  if (!req.file) {
    return res.status(400).json({ message: 'No image file provided' });
  }

  try {

    const imageUrl = `/uploads/${req.file.filename}`;

    const user = await prisma.user.update({
      where: { id: parseInt(id) },
      data: { profileImage: imageUrl }
    });

    res.json({
      message: 'Profile image uploaded successfully',
      imageUrl: imageUrl,
      user
    });
  } catch (err) {
    console.error('Upload Error:', err);
    res.status(500).json({ error: err.message, stack: err.stack });
  }
};

// Upload Employee Document
exports.uploadDocument = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file provided' });
  }

  try {
    const fileUrl = `/uploads/${req.file.filename}`;
    res.json({
      message: 'Document uploaded successfully',
      fileUrl: fileUrl,
      fileName: req.file.originalname
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get specific user permissions
exports.getEmployeePermissions = async (req, res) => {
  const { id } = req.params;
  try {
    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
      select: { allowedModules: true }
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user.allowedModules || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
