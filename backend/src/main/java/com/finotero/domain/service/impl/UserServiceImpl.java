package com.finotero.domain.service.impl;

import com.finotero.domain.entity.User;
import com.finotero.domain.repository.UserRepository;
import com.finotero.domain.exception.ResourceNotFoundException;
import com.finotero.domain.service.UserService;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;

    public UserServiceImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    @Override
    public User getUserById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
    }

    @Override
    public User createUser(User user) {
        return userRepository.save(user);
    }

    @Override
    public User updateUser(UUID id, User userDetails) {
        User existingUser = getUserById(id);
        // Map details from userDetails to existingUser as required by entity definition
        return userRepository.save(existingUser);
    }

    @Override
    public void deleteUser(UUID id) {
        User existingUser = getUserById(id);
        userRepository.delete(existingUser);
    }
}