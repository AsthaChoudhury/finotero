package com.finotero.domain.service;

import com.finotero.domain.entity.User;
import java.util.List;
import java.util.UUID;

public interface UserService {
    List<User> getAllUsers();

    User getUserById(UUID id);

    User createUser(User user);

    User updateUser(UUID id, User userDetails);

    void deleteUser(UUID id);

}