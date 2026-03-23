import { UserModel } from "../models/user.model.js";

export const getUsers = async(req,res)=>{
 try{

  const users = await UserModel.getUsers()

  res.json(users)

 }catch(error){
  res.status(500).json(error)
 }
}

export const getUser = async(req,res)=>{
 try{

  const user = await UserModel.getUserById(req.params.id)

  res.json(user)

 }catch(error){
  res.status(500).json(error)
 }
}

export const updateUser = async(req,res)=>{
 try{

  await UserModel.updateUser(req.params.id,req.body)

  res.json({message:"Usuario actualizado"})

 }catch(error){
  if (error && error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ message: "El correo ya esta en uso" });
  }
  res.status(500).json(error)
 }
}

export const updateUserRole = async(req,res)=>{
 try{

  await UserModel.updateRole(req.params.id,req.body.role)

  res.json({message:"Rol actualizado"})

 }catch(error){
  res.status(500).json(error)
 }
}

export const updateUserStatus = async(req,res)=>{
 try{

  await UserModel.updateStatus(req.params.id,req.body.status)

  res.json({message:"Estado actualizado"})

 }catch(error){
  res.status(500).json(error)
 }
}

export const deleteUser = async(req,res)=>{
 try{

  await UserModel.deleteUser(req.params.id)

  res.json({message:"Usuario eliminado"})

 }catch(error){
  res.status(500).json(error)
 }
}
