// package com.finotero.domain.repository;

// import com.finotero.domain.entity.Entity;
// import com.finotero.domain.enums.EntityType;
// import org.springframework.data.jpa.repository.JpaRepository;
// import org.springframework.stereotype.Repository;

// import java.util.List;
// import java.util.Optional;

// @Repository
// public interface EntityRepository extends JpaRepository<Entity, Long> {

// List<EntityType> findByType(EntityType type);

// Optional<Entity> findByPanNumber(String panNumber);
// }